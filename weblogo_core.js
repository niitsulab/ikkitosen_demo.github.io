(function (global) {
  'use strict';

  const AA = 'ACDEFGHIKLMNPQRSTVWY'.split('');
  const AA_INDEX = Object.fromEntries(AA.map((a, i) => [a, i]));
  const LN2 = Math.log(2);
  const YMAX_BITS = Math.log(20) / LN2;
  const DEFAULT_PRIOR_WEIGHT = Math.sqrt(20.0);
  const AUTO_BG = {
    A: 0.082, R: 0.057, N: 0.044, D: 0.053, C: 0.017,
    Q: 0.040, E: 0.062, G: 0.072, H: 0.022, I: 0.052,
    L: 0.090, K: 0.057, M: 0.024, F: 0.039, P: 0.051,
    S: 0.069, T: 0.058, W: 0.013, Y: 0.032, V: 0.066
  };

  function parseFasta(text) {
    const records = [];
    let name = null;
    let parts = [];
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
    return records.filter(r => r.sequence.length > 0);
  }

  function validateAlignment(records) {
    if (!records.length) throw new Error('No FASTA sequences were found.');
    const length = records[0].sequence.length;
    for (const rec of records.slice(1)) {
      if (rec.sequence.length !== length) {
        throw new Error(
          `WebLogo requires an aligned equal-length MSA: ${rec.name} has length ${rec.sequence.length}, ` +
          `first sequence has length ${length}.`
        );
      }
    }
    return length;
  }

  function backgroundVector(mode) {
    if (mode === 'uniform') return AA.map(() => 1 / 20);
    if (mode === 'auto') return AA.map(a => AUTO_BG[a]);
    if (mode === 'none') return AA.map(() => 1 / 20);
    throw new Error('background must be auto, uniform, or none');
  }

  // Asymptotic expansions with recurrence, accurate for positive alpha used here.
  function digamma(x) {
    let r = 0;
    while (x < 8) { r -= 1 / x; x += 1; }
    const z = 1 / x;
    const z2 = z * z;
    r += Math.log(x) - 0.5 * z - z2 * (1 / 12 - z2 * (1 / 120 - z2 * (1 / 252 - z2 * (1 / 240))));
    return r;
  }

  function trigamma(x) {
    let r = 0;
    while (x < 8) { r += 1 / (x * x); x += 1; }
    const z = 1 / x;
    const z2 = z * z;
    const z3 = z2 * z;
    const z5 = z3 * z2;
    const z7 = z5 * z2;
    const z9 = z7 * z2;
    r += z + 0.5 * z2 + z3 / 6 - z5 / 30 + z7 / 42 - z9 / 30;
    return r;
  }

  function logGamma(z) {
    const p = [
      0.99999999999980993, 676.5203681218851, -1259.1392167224028,
      771.32342877765313, -176.61502916214059, 12.507343278686905,
      -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
    ];
    if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
    z -= 1;
    let x = p[0];
    for (let i = 1; i < p.length; i++) x += p[i] / (z + i);
    const t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function regularizedGammaP(a, x) {
    if (x <= 0) return 0;
    const gln = logGamma(a);
    const EPS = 1e-13;
    const FPMIN = 1e-300;
    const ITMAX = 300;
    if (x < a + 1) {
      let ap = a;
      let sum = 1 / a;
      let del = sum;
      for (let n = 1; n <= ITMAX; n++) {
        ap += 1;
        del *= x / ap;
        sum += del;
        if (Math.abs(del) < Math.abs(sum) * EPS) break;
      }
      return Math.min(1, Math.max(0, sum * Math.exp(-x + a * Math.log(x) - gln)));
    }
    let b = x + 1 - a;
    let c = 1 / FPMIN;
    let d = 1 / b;
    let h = d;
    for (let i = 1; i <= ITMAX; i++) {
      const an = -i * (i - a);
      b += 2;
      d = an * d + b;
      if (Math.abs(d) < FPMIN) d = FPMIN;
      c = b + an / c;
      if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    const q = Math.exp(-x + a * Math.log(x) - gln) * h;
    return Math.min(1, Math.max(0, 1 - q));
  }

  function gammaQuantile(prob, shape, rate) {
    if (prob <= 0) return 0;
    if (prob >= 1) return Infinity;
    const mean = shape / rate;
    const sd = Math.sqrt(shape) / rate;
    let lo = 0;
    let hi = Math.max(mean + 8 * sd, 1 / rate, 1e-8);
    let guard = 0;
    while (regularizedGammaP(shape, rate * hi) < prob && guard < 100) {
      hi *= 2;
      guard += 1;
    }
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      if (regularizedGammaP(shape, rate * mid) < prob) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function meanEntropy(alpha) {
    const A = alpha.reduce((s, v) => s + v, 0);
    let ent = digamma(A + 1);
    for (const a of alpha) if (a > 0) ent -= a * digamma(a + 1) / A;
    return ent;
  }

  function varianceEntropy(alpha) {
    const A = alpha.reduce((s, v) => s + v, 0);
    const A2 = A * (A + 1);
    const dg1 = alpha.map(a => digamma(a + 1));
    const dg2 = alpha.map(a => digamma(a + 2));
    const tg2 = alpha.map(a => trigamma(a + 2));
    const dgA = digamma(A + 2);
    const tgA = trigamma(A + 2);
    const mean = meanEntropy(alpha);
    let v = 0;
    for (let i = 0; i < alpha.length; i++) {
      for (let j = 0; j < alpha.length; j++) {
        if (i !== j) {
          v += (((dg1[i] - dgA) * (dg1[j] - dgA) - tgA) * alpha[i] * alpha[j]) / A2;
        } else {
          v += (((dg2[i] - dgA) ** 2 + (tg2[i] - tgA)) * alpha[i] * (alpha[i] + 1)) / A2;
        }
      }
    }
    return Math.max(0, v - mean * mean);
  }

  function varianceX(alpha, x) {
    const A = alpha.reduce((s, v) => s + v, 0);
    let v = 0;
    for (let i = 0; i < alpha.length; i++) {
      for (let j = 0; j < alpha.length; j++) {
        const cov = i === j
          ? alpha[i] * (1 - alpha[i] / A) / (A * (A + 1))
          : -alpha[i] * alpha[j] / (A * A * (A + 1));
        v += x[i] * cov * x[j];
      }
    }
    return Math.max(0, v);
  }

  function meanRelativeEntropy(alpha, q) {
    const A = alpha.reduce((s, v) => s + v, 0);
    let cross = 0;
    for (let i = 0; i < alpha.length; i++) cross += (alpha[i] / A) * Math.log(q[i]);
    return -cross - meanEntropy(alpha);
  }

  function varianceRelativeEntropy(alpha, q) {
    return Math.max(0, varianceX(alpha, q.map(Math.log)) + varianceEntropy(alpha));
  }

  function relativeEntropyInterval(alpha, q, frac = 0.95) {
    const mean = meanRelativeEntropy(alpha, q);
    const variance = varianceRelativeEntropy(alpha, q);
    if (!(variance > 1e-15) || !(mean > 0)) return [Math.max(0, mean), Math.max(0, mean)];
    const sd = Math.sqrt(variance);
    if (mean / sd > 3) return [Math.max(0, mean - 1.96 * sd), mean + 1.96 * sd];
    const shape = mean * mean / variance;
    const rate = shape / mean;
    const tail = (1 - frac) / 2;
    return [gammaQuantile(tail, shape, rate), gammaQuantile(1 - tail, shape, rate)];
  }

  function classicalInformationNats(counts) {
    const total = counts.reduce((s, v) => s + v, 0);
    if (!total) return 0;
    let H = 0;
    for (const c of counts) if (c > 0) {
      const p = c / total;
      H -= p * Math.log(p);
    }
    return Math.log(20) - H;
  }

  function letterHeights(result) {
    if (!result.n_valid) return [];
    const items = AA.map((aa, i) => ({ aa, count: result.counts[i] }));
    // Same stable tie behavior as WebLogo: symbol descending, then count ascending.
    items.sort((a, b) => b.aa.localeCompare(a.aa));
    items.sort((a, b) => a.count - b.count);
    return items.filter(x => x.count > 0).map(x => ({
      aa: x.aa,
      count: x.count,
      height_bits: result.stack_bits * x.count / result.n_valid
    }));
  }

  function analyzeAlignment(records, options = {}) {
    const length = validateAlignment(records);
    const background = options.background || 'auto';
    const smallSample = options.smallSample !== false;
    const priorWeight = options.priorWeight == null ? DEFAULT_PRIOR_WEIGHT : Number(options.priorWeight);
    const ciFraction = options.ciFraction == null ? 0.95 : Number(options.ciFraction);
    const q = backgroundVector(background);
    const doBayesian = smallSample && background !== 'none';

    const matrix = Array.from({ length }, () => Array(20).fill(0));
    for (const rec of records) {
      for (let pos = 0; pos < rec.sequence.length; pos++) {
        const idx = AA_INDEX[rec.sequence[pos]];
        if (idx !== undefined) matrix[pos][idx] += 1;
      }
    }
    const valid = matrix.map(c => c.reduce((s, v) => s + v, 0));
    const maxValid = Math.max(...valid);
    if (!maxValid) throw new Error('No canonical amino-acid counts were found.');

    return matrix.map((counts, pos) => {
      const nValid = valid[pos];
      const widthFraction = nValid / maxValid;
      if (!nValid) {
        return { position: pos + 1, counts, n_valid: 0, width_fraction: widthFraction,
          stack_bits: 0, ci95_low_bits: null, ci95_high_bits: null, consensus: '-', letters: [] };
      }
      let stackBits, low = null, high = null;
      if (doBayesian) {
        const posterior = counts.map((c, i) => c + priorWeight * q[i]);
        stackBits = meanRelativeEntropy(posterior, q) / LN2;
        const interval = relativeEntropyInterval(posterior, q, ciFraction);
        low = interval[0] / LN2;
        high = interval[1] / LN2;
      } else {
        stackBits = classicalInformationNats(counts) / LN2;
      }
      const maxCount = Math.max(...counts);
      const tied = AA.filter((aa, i) => counts[i] === maxCount).sort().reverse();
      const result = {
        position: pos + 1,
        counts,
        n_valid: nValid,
        width_fraction: widthFraction,
        stack_bits: stackBits,
        ci95_low_bits: low,
        ci95_high_bits: high,
        consensus: maxCount > 0 ? tied[0] : '-'
      };
      result.letters = letterHeights(result);
      return result;
    });
  }

  function residueColor(aa) {
    if ('RKDENQ'.includes(aa)) return '#0000cc';
    if ('SGHTAP'.includes(aa)) return '#009900';
    return '#111111';
  }

  const api = {
    AA, AUTO_BG, LN2, YMAX_BITS, DEFAULT_PRIOR_WEIGHT,
    parseFasta, validateAlignment, backgroundVector,
    meanEntropy, varianceEntropy, meanRelativeEntropy, varianceRelativeEntropy,
    relativeEntropyInterval, analyzeAlignment, letterHeights, residueColor
  };

  global.WebLogoCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
