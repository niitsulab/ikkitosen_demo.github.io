(function (global) {
  'use strict';

  function parseFasta(text) {
    const records = [];
    let name = null, parts = [];
    for (const raw of String(text).split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('>')) {
        if (name !== null) records.push({ name, sequence: parts.join('').toUpperCase() });
        name = line.slice(1).trim() || `sequence_${records.length + 1}`;
        parts = [];
      } else if (name !== null) {
        parts.push(line.replace(/\s+/g, ''));
      }
    }
    if (name !== null) records.push({ name, sequence: parts.join('').toUpperCase() });
    const out = records.filter(r => r.sequence.length > 0);
    if (!out.length) throw new Error('No FASTA sequences were found.');
    return out;
  }

  function kmerSet(seq, k) {
    seq = String(seq).toUpperCase().replace(/[^A-Z]/g, '');
    const s = new Set();
    if (!seq) return s;
    if (seq.length < k) { s.add(seq); return s; }
    for (let i = 0; i <= seq.length - k; i++) s.add(seq.slice(i, i + k));
    return s;
  }

  function jaccard(a, b) {
    if (!a.size && !b.size) return 1;
    if (!a.size || !b.size) return 0;
    const small = a.size <= b.size ? a : b;
    const large = a.size <= b.size ? b : a;
    let inter = 0;
    for (const x of small) if (large.has(x)) inter++;
    const union = a.size + b.size - inter;
    return union ? inter / union : 0;
  }

  function computeKmerPseudoEvalues(records, k = 3, scoreScale = 50) {
    k = Math.max(1, Math.floor(Number(k) || 3));
    scoreScale = Math.max(1e-9, Number(scoreScale) || 50);
    const sets = records.map(r => kmerSet(r.sequence, k));
    const pairs = [];
    for (let i = 0; i < records.length - 1; i++) {
      for (let j = i + 1; j < records.length; j++) {
        const sim = jaccard(sets[i], sets[j]);
        const evalue = Math.max(1e-300, Math.min(1, Math.pow(10, -scoreScale * sim)));
        pairs.push({ i, j, evalue, attraction: 0, sourceSimilarity: sim });
      }
    }
    return pairs;
  }

  function parsePairwiseTSV(text, records) {
    const nameMap = new Map();
    records.forEach((r, i) => { nameMap.set(r.name, i); nameMap.set(r.name.split(/\s+/)[0], i); });
    const best = new Map();
    let lineNo = 0;
    for (const raw of String(text).split(/\r?\n/)) {
      lineNo++;
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const p = line.split(/\s+/);
      if (p.length < 3) throw new Error(`Invalid pairwise TSV line ${lineNo}: expected id1 id2 evalue`);
      if (!nameMap.has(p[0]) || !nameMap.has(p[1])) throw new Error(`Unknown sequence id at pairwise line ${lineNo}`);
      let i = nameMap.get(p[0]), j = nameMap.get(p[1]);
      if (i === j) continue;
      if (i > j) [i, j] = [j, i];
      let ev = Number(p[2]);
      if (!Number.isFinite(ev) || ev < 0) throw new Error(`Invalid E-value at pairwise line ${lineNo}`);
      ev = Math.max(1e-300, ev);
      const key = `${i},${j}`;
      if (!best.has(key) || ev < best.get(key).evalue) best.set(key, { i, j, evalue: ev, attraction: 0 });
    }
    return Array.from(best.values()).sort((a, b) => a.i - b.i || a.j - b.j);
  }

  function calculateAttractionValues(pairs) {
    let maxv = 0;
    const vals = pairs.map(p => {
      const v = p.evalue > 1 ? 0 : -Math.log10(Math.max(p.evalue, 1e-300));
      if (v > maxv) maxv = v;
      return v;
    });
    return pairs.map((p, idx) => ({ ...p, attraction: maxv > 0 ? vals[idx] / maxv : 0 }));
  }

  function connectedPairs(pairs, cutoff) {
    cutoff = Number(cutoff);
    return pairs.filter(p => p.evalue <= cutoff);
  }

  function components(n, pairs) {
    const adj = Array.from({ length: n }, () => []);
    for (const p of pairs) { adj[p.i].push(p.j); adj[p.j].push(p.i); }
    const comp = new Int32Array(n); comp.fill(-1);
    let cid = 0;
    for (let s = 0; s < n; s++) {
      if (comp[s] >= 0) continue;
      const stack = [s]; comp[s] = cid;
      while (stack.length) {
        const v = stack.pop();
        for (const u of adj[v]) if (comp[u] < 0) { comp[u] = cid; stack.push(u); }
      }
      cid++;
    }
    return { labels: comp, count: cid };
  }

  function makeRng(seed) {
    let x = (Number(seed) || 1) >>> 0;
    return function () {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      return (x >>> 0) / 4294967296;
    };
  }

  function createLayout(n, dimensions = 2, seed = 1) {
    dimensions = dimensions === 3 ? 3 : 2;
    const rng = makeRng(seed);
    const coordinates = Array.from({ length: n }, () => Array.from({ length: dimensions }, () => rng() - 0.5));
    const lastMovement = Array.from({ length: n }, () => Array(dimensions).fill(0));
    return { coordinates, lastMovement, temperature: 1, rounds: 0, dimensions };
  }

  function stepLayout(state, pairs, opts = {}) {
    const n = state.coordinates.length;
    if (!n) return state;
    const d = state.dimensions;
    const attVal = Number(opts.attVal ?? 10);
    const attExp = Number(opts.attExp ?? 1);
    const repVal = Number(opts.repVal ?? 10);
    const repExp = Number(opts.repExp ?? 1);
    const dampening = Number(opts.dampening ?? 0.2);
    const gravity = Number(opts.gravity ?? 1);
    const maxmove = Number(opts.maxmove ?? 0.1);
    const cooling = Number(opts.cooling ?? 1);
    const cutoff = Number(opts.cutoff ?? 1e-4);
    const approximateRepulsionSamples = Math.max(0, Math.floor(Number(opts.approximateRepulsionSamples ?? 0)));

    const connected = new Map();
    for (const p of pairs) if (p.evalue <= cutoff) connected.set(`${p.i},${p.j}`, p);
    const movement = Array.from({ length: n }, () => Array(d).fill(0));

    if (approximateRepulsionSamples > 0 && n > approximateRepulsionSamples + 1) {
      // Optional acceleration. Attraction remains exact; repulsion is sampled and rescaled.
      const rng = makeRng((state.rounds + 1) * 2654435761);
      for (let i = 0; i < n; i++) {
        for (let s = 0; s < approximateRepulsionSamples; s++) {
          let j = Math.floor(rng() * (n - 1)); if (j >= i) j++;
          const distVec = Array(d); let dsq = 0;
          for (let k = 0; k < d; k++) { const v = state.coordinates[i][k] - state.coordinates[j][k]; distVec[k] = v; dsq += v * v; }
          const dist = Math.sqrt(dsq) || 1e-6;
          const scale = (n - 1) / approximateRepulsionSamples;
          const repForce = repVal / Math.pow(dist, repExp) * scale;
          for (let k = 0; k < d; k++) movement[i][k] += distVec[k] / dist * repForce;
        }
      }
      for (const p of connected.values()) {
        const i = p.i, j = p.j, distVec = Array(d); let dsq = 0;
        for (let k = 0; k < d; k++) { const v = state.coordinates[i][k] - state.coordinates[j][k]; distVec[k] = v; dsq += v * v; }
        const dist = Math.sqrt(dsq) || 1e-6;
        const attForce = p.attraction * attVal * Math.pow(dist, attExp);
        for (let k = 0; k < d; k++) { const mv = distVec[k] / dist * attForce; movement[i][k] -= mv; movement[j][k] += mv; }
      }
    } else {
      for (let i = 0; i < n - 1; i++) {
        for (let j = i + 1; j < n; j++) {
          const distVec = Array(d); let dsq = 0;
          for (let k = 0; k < d; k++) { const v = state.coordinates[i][k] - state.coordinates[j][k]; distVec[k] = v; dsq += v * v; }
          const dist = Math.sqrt(dsq) || 1e-6;
          const repForce = repVal / Math.pow(dist, repExp);
          for (let k = 0; k < d; k++) {
            const mv = distVec[k] / dist * repForce;
            movement[i][k] += mv; movement[j][k] -= mv;
          }
          const p = connected.get(`${i},${j}`);
          if (p) {
            const attForce = p.attraction * attVal * Math.pow(dist, attExp);
            for (let k = 0; k < d; k++) {
              const mv = distVec[k] / dist * attForce;
              movement[i][k] -= mv; movement[j][k] += mv;
            }
          }
        }
      }
    }

    for (let i = 0; i < n; i++) {
      let norm2 = 0;
      for (let k = 0; k < d; k++) {
        movement[i][k] -= state.coordinates[i][k] * gravity;
        movement[i][k] += state.lastMovement[i][k] * (1 - dampening);
        movement[i][k] *= state.temperature;
        movement[i][k] /= n;
        norm2 += movement[i][k] * movement[i][k];
      }
      const norm = Math.sqrt(norm2) || 1e-6;
      if (norm > maxmove) {
        const f = maxmove / norm;
        for (let k = 0; k < d; k++) movement[i][k] *= f;
      }
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < d; k++) state.coordinates[i][k] += movement[i][k];
    state.lastMovement = movement.map(v => v.slice());
    state.temperature *= cooling;
    state.rounds++;
    return state;
  }

  global.ClansCore = {
    parseFasta, computeKmerPseudoEvalues, parsePairwiseTSV, calculateAttractionValues,
    connectedPairs, components, createLayout, stepLayout
  };
})(typeof window !== 'undefined' ? window : globalThis);
