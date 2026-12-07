/* IkkiTosen Web Demo — replay layer.  Loaded BEFORE the (unmodified) v2 UI.
   Replaces window.fetch for /api/* with answers recorded from a real v2 server (tools/build_demo_data.py).
   Rules below must match build_demo_data.py:  route key = "METHOD /api/path";  frames = manifest.frames[sid][selection]. */
(() => {
'use strict';
if (location.protocol === 'file:') addEventListener('DOMContentLoaded', () => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;background:#fff3cd;color:#533f03;padding:8px 14px;font:13px sans-serif;border-bottom:1px solid #e0c36a'; d.textContent = 'This demo is opened as a local file (file://). Many browsers block it from loading its own data; if the page stays blank or empty, serve the folder instead: open a terminal in this folder, run  python3 -m http.server 8765  and open http://127.0.0.1:8765/ .'; document.body.append(d); });
const realFetch = window.fetch.bind(window);
const ROOT = new URL('.', document.baseURI);           // works at the domain root and under /repo/ sub-paths
const at = rel => new URL(rel, ROOT).href;
const J = (v, status = 200) => new Response(JSON.stringify(v), {status, headers: {'Content-Type': 'application/json'}});
const B = (buf, status = 200) => new Response(buf, {status, headers: {'Content-Type': 'application/octet-stream'}});
const NA = what => {const detail='Not available in the web demo: '+what+'. This needs the full IkkiTosen (local Python backend).';window.DEMO_R5?.unavailableFromApi(detail);return J({detail},501);};
const enc = new TextEncoder();

let manifest = null, loading = null;
const load = () => manifest ? Promise.resolve(manifest) : (loading ||= realFetch(at('data/api/manifest.json'), {cache: 'no-store'})
  .then(r => { if (!r.ok) throw new Error('data/api/manifest.json is missing: run tools/build_demo_data.py'); return r.json(); })
  .then(m => { resetStaleStore(m); return (manifest = m); }));

/* ---- per-browser state (workspace session, preferences) ---- */
/* r6.1: workspace sessions are per TAB (sessionStorage, keyed by site path) so several tabs/users on one origin never overwrite each other; preferences stay shared. */
const TAB_KEYS = new Set(['sessions', 'revision']);
const stg = k => (TAB_KEYS.has(k) ? sessionStorage : localStorage), skey = k => 'ikki-web-' + (TAB_KEYS.has(k) ? location.pathname + '-' : '') + k;
const store = {get(k, d) { try { return JSON.parse(stg(k).getItem(skey(k))) ?? d; } catch { return d; } },
               set(k, v) { try { stg(k).setItem(skey(k), JSON.stringify(v)); } catch {} }};
const sessions = store.get('sessions', {}), revisions = store.get('revision', {});
const saveSession = (name, body) => { sessions[name] = body?.state || {}; revisions[name] = (revisions[name] || 0) + 1; store.set('sessions', sessions); store.set('revision', revisions); return {revision: revisions[name], state: sessions[name]}; };
/* A saved workspace (same browser origin, possibly written by an older demo on the same host:port) must not reopen a server-only analysis tab on entry. */
const getSession = name => { const s = {...(sessions[name] || {})}; if (s.suiteTab120) s.suiteTab120 = ''; return {revision: revisions[name] || 0, state: s}; };
const resetStaleStore = m => { const sig = [m.notes?.version, Object.keys(m.routes || {}).length, (m.notes?.showgn?.ids || []).length, Object.keys(m.notes?.somato || {}).join(',')].join('|');
  if (store.get('sig', null) !== sig) { for (const k of Object.keys(sessions)) delete sessions[k]; for (const k of Object.keys(revisions)) delete revisions[k]; store.set('sessions', sessions); store.set('revision', revisions); store.set('sig', sig); } };

/* ---- helpers ---- */
/* byte-aware LRU (64 MiB) + at most 4 concurrent file fetches; a hit moves the entry to the most-recent end; entries still loading are never evicted */
const cache = new Map(), LRU_LIMIT = 64 * 2 ** 20, MAXC = 4; let cacheBytes = 0, active = 0; const waitQ = [];
const stats = (globalThis.__ikkiCacheStats ||= {fetches: 0, hits: 0, evictions: 0, maxActive: 0});
const slot = () => new Promise(res => { const go = () => { if (active < MAXC) { active++; stats.maxActive = Math.max(stats.maxActive, active); res(); } else waitQ.push(go); }; go(); });
const release = () => { active--; const n = waitQ.shift(); if (n) n(); };
function evict() { for (const [k, e] of cache) { if (cacheBytes <= LRU_LIMIT) break; if (!e.bytes) continue; cache.delete(k); cacheBytes -= e.bytes; stats.evictions++; } }
async function file(rel, kind) {
  const hit = cache.get(rel);
  if (hit) { cache.delete(rel); cache.set(rel, hit); stats.hits++; return hit.p; }
  const e = {bytes: 0};
  e.p = (async () => { await slot(); try { stats.fetches++; const r = await realFetch(at(rel)); if (!r.ok) throw new Error('Missing demo file ' + rel);
    const rr = rel.endsWith('.gz') ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))) : r;
    const v = kind === 'json' ? await rr.json() : await rr.arrayBuffer(); e.bytes = kind === 'json' ? JSON.stringify(v).length * 2 : v.byteLength; cacheBytes += e.bytes; evict(); return v;
  } catch (err) { cache.delete(rel); throw err; } finally { release(); } })();
  cache.set(rel, e); return e.p;
}
const bodyOf = init => { try { return init && typeof init.body === 'string' ? JSON.parse(init.body) : undefined; } catch { return undefined; } };
const sameSet = (a, b) => a.length === b.length && new Set(a).size === new Set(b).size && a.every(x => new Set(b).has(x));

/* ---- frames (SomaTO) ---- */
function pickFrame(m, sid, selection, time) {
  const sets = m.frames[sid]; if (!sets) return null;
  const sel = String(selection || '').trim().toLowerCase();
  const slot = sets[sel] || (sel === '' ? Object.values(sets)[0] : null);
  if (!slot) return {error: 'Selection "' + selection + '" is not in the demo data. Available: ' + Object.keys(sets).join(', ')};
  const info = m.notes.somato?.[sid]; const half = info ? info.dt_ps * info.stride / 2 + 1e-6 : Infinity;
  let best = 0, d = Infinity;
  for (let i = 0; i < slot.times.length; i++) { const e = Math.abs(slot.times[i] - time); if (e < d) { d = e; best = i; } }
  if (d > half) return {none: true};
  return {file: slot.files[best], time: slot.times[best]};
}
async function framesBatch(m, sid, body) {
  const parts = [], index = []; let off = 0;
  for (const t of body.times || []) {
    const f = pickFrame(m, sid, body.selection, +t); if (!f || f.error || f.none) throw new Error(f?.error || 'Frame outside the recorded range');
    const buf = new Uint8Array(await file(f.file, 'bin')); parts.push(buf); index.push({time: +t, offset: off, length: buf.length}); off += buf.length;
  }
  const head = enc.encode(JSON.stringify({frames: index})), out = new Uint8Array(8 + head.length + off), dv = new DataView(out.buffer);
  dv.setUint32(0, parts.length, true); dv.setUint32(4, head.length, true); out.set(head, 8); let o = 8 + head.length; for (const p of parts) { out.set(p, o); o += p.length; }
  return out.buffer;
}

/* ---- sequence tables for sub-selections (derived from the full recorded table) ---- */
function filterTable(full, ids) {
  const t = structuredClone(full), want = new Set(ids);
  t.rows = (t.rows || []).filter(r => want.has(r.id));
  if (Array.isArray(t.frequencies) && t.columns) {
    const letters = 'ACDEFGHIKLMNPQRSTVWY';
    const sidOf = r => r.full_sequence || r.sequence || r.id, seen = new Set(), uniq = t.rows.filter(r => { const s = sidOf(r); if (seen.has(s)) return false; seen.add(s); return true; });
    t.analysis_count_unique_sequences = uniq.length; t.analysis_count=uniq.length;
    t.frequencies = t.columns.map((_, k) => { const counts = {}; for (const r of uniq) { const a = r.sequence?.[k] || '-'; counts[a] = (counts[a] || 0) + 1; }
      const total = Math.max(1, uniq.length), probabilities = Object.fromEntries([...letters].map(a => [a, (counts[a] || 0) / total]));
      const ranks = Object.fromEntries([...letters].sort((a, b) => (counts[b] || 0) - (counts[a] || 0) || a.localeCompare(b)).map((a, i) => [a, i + 1]));
      let entropy = 0; for (const v of Object.values(probabilities)) if (v > 0) entropy -= v * Math.log2(v);
      return {counts, ranks, probabilities, conservation: Math.max(0, ...Object.values(probabilities)), entropy, gaps: counts['-'] || 0}; });
    t.consensus_sequence=t.frequencies.map(f=>[...letters].sort((a,b)=>(f.counts[b]||0)-(f.counts[a]||0)||a.localeCompare(b)).find(a=>f.counts[a]>0)||'-').join('');
    t.pinned_rows=(t.pinned_rows||[]).map(r=>r.kind==='consensus'?{...r,sequence:t.consensus_sequence,full_sequence:t.consensus_sequence}:r);
  }
  return t;
}
function packTable(t) {   // EIDOS01 sequence packet, schema ikki.sequence.v1 (same layout as the v2 server's index_many.sequence_packet)
  const rows = t.rows || [], n = (t.columns || []).length, mat = new Uint8Array(rows.length * n);
  rows.forEach((r, i) => mat.set(enc.encode((r.sequence || '').padEnd(n, '-').slice(0, n)), i * n));
  const meta = {...t, rows: rows.map(({sequence, ...r}) => r), schema: 'ikki.sequence.v1'};
  const layout = {sequence_u8: {offset: 0, dtype: 'u1', shape: [rows.length, n], bytes: mat.length}};
  const h = enc.encode(JSON.stringify({...meta, fields: layout})), hs = Math.ceil(h.length / 4) * 4, out = new Uint8Array(16 + hs + mat.length), dv = new DataView(out.buffer);
  out.set(enc.encode('EIDOS01\0'), 0); dv.setUint32(8, hs, true); dv.setUint32(12, mat.length, true); out.set(h, 16); out.fill(32, 16 + h.length, 16 + hs); out.set(mat, 16 + hs); return out.buffer;
}

/* ---- rigid alignment of recorded structures (uses the UI's own fit.js / geometry.js) ---- */
async function align(m, req) {
  const [{decode}, {fitPackets}] = await Promise.all([import(at('geometry.js')), import(at('fit.js'))]);
  const get = async id => { const r = m.routes[`GET /api/model/${id}/packet`]; if (!r) throw new Error('No recorded geometry'); return decode(await file(r.f, 'bin')); };
  const ref = await get(String(req.reference || '')), results = [], excluded = [];
  for (const id of req.ids || []) { try { results.push({id, ...fitPackets(await get(id), ref, req.fit || 'all')}); } catch (e) { excluded.push({id, error: String(e?.message || e)}); } }
  return {reference: req.reference, results, excluded, method: 'browser-rigid-ca', scope: 'recorded-structures'};
}

/* ---- the router ---- */
async function route(method, path, query, body) {
  const m = await load(), key = `${method} ${path}`;
  const jobs = (globalThis.__ikkiJobs ||= new Map());
  const startJob = async (jkey, post) => { const rel = m.jobs[jkey]; if (!rel) return null; const job = await file(rel, 'json'); const id = 'rec-' + Math.random().toString(36).slice(2); jobs.set(id, post ? post(structuredClone(job)) : structuredClone(job)); return J({id, status: 'queued'}); };

  /* quiet, always-OK routes */
  if (path.startsWith('/api/auth/') || path.startsWith('/api/client/') || path === '/api/quit' || path === '/api/workspace/keep' || path === '/api/csp-report' || path.startsWith('/api/feedback/') && method === 'GET') return J({ok: true, token: 'static-demo'});
  if (path === '/api/console127/events') return J({events: [], cursor: +((query && (query.get ? query.get('after') : query.after)) || 0)});   // the Python console is not part of the web demo: honest 'no events'
  if (path === '/api/somato/systems' && !m.routes[key]) return J({systems: []});   // SomaTO has no data in this demo: honest empty list
  if (path === '/api/ensemble120/rows') {   /* recorded from the real v2 server for all models; a requested subset is a plain per-model filter (not a new analysis) */
    const rr = m.routes['POST /api/ensemble120/rows#' + String(body?.chain || 'auto')]; if (!rr) return J({rows: []});
    const d = await file(rr.f, 'json'), ids = (body?.ids || []).map(String); if (!ids.length) return J(d); const by = new Map(d.rows.map(r => [String(r.id), r]));
    return J({...d, rows: ids.map(i => by.get(i)).filter(Boolean)}); }
  if (path === '/api/ensemble120/analyze' && window.DEMO_R62) { try { const rr = await window.DEMO_R62.ensemble(body); if (rr) { const id = 'r62-' + Math.random().toString(36).slice(2); jobs.set(id, {id, status: 'done', progress: 1, message: 'Complete', result: rr}); return J({id, status: 'queued'}); } } catch (e) { if (e.na) return NA(e.message); throw e; } }
  if (path === '/api/sequence-space140/analyze' && window.DEMO_R62) { try { const rr = await window.DEMO_R62.space(body); const id = 'r62-' + Math.random().toString(36).slice(2); jobs.set(id, {id, status: 'done', progress: 1, message: 'Complete', result: rr}); return J({id, status: 'queued'}); } catch (e) { if (e.na) return NA(e.message); throw e; } }
  if (path === '/api/ensemble120/analyze') {   /* exact recorded setting on exactly the recorded models, else a plain refusal */
    const ids = (body?.ids || []).map(String), kind = String(body?.kind || ''), o = body?.options || {}, nz = v => v == null || v === '' || v === false;
    const eq = (a, b) => (nz(a) && nz(b)) || (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)) : a === b);
    if (sameSet(ids, m.notes.showgn?.ids || [])) { const hit = (m.notes.ens_table || []).find(t => t.kind === kind && [...new Set([...Object.keys(t.options), ...Object.keys(o)])].every(k => eq(t.options[k], o[k])));
      if (hit) { const r = await startJob(hit.key); if (r) return r; } }
    const f = (m.notes.ens_failed || []).find(t => t.kind === kind && eq(t.options.similarity, o.similarity));
    return NA(kind.toUpperCase() + ' with this setting is not precomputed (recorded: ' + (m.notes.ens_table || []).filter(t => t.kind === kind).length + ' settings for all ' + (m.notes.showgn?.ids || []).length + ' models' + (f ? '; the BLAST+ similarity could not be recorded because BLAST+ was not installed on the recording host - use the k-mer graph' : '') + ')'); }   /* the server-side ensemble suite is not part of the web demo: honest empty list instead of an error that stops the page */
  if (path === '/api/fs/places') return J({places: []});
  if (path === '/api/health') return J({ok: true, product: 'IkkiTosen', version: m.notes.version});
  if (path === '/api/ui-prefs') { if (method === 'PUT') { store.set('prefs', body || {}); return J(body || {}); } return J(store.get('prefs', {})); }
  if (['/api/log', '/api/operations121'].includes(path)) return J({items: [], entries: [], events: []});
  if (['/api/plugins', '/api/templates', '/api/groups121'].includes(path) || path === '/api/analysis-spec143/list') return J({items: [], groups: []});
  if (path === '/api/tools126') return J({tools: [], platform: 'Browser'});
  if (path === '/api/native127') return J({available: false, backend: 'browser'});
  if (path === '/api/launcher-image') { const r = await realFetch(at('assets/launcher.png')); return r.ok ? B(await r.arrayBuffer()) : new Response(null, {status: 404}); }
  if (path.startsWith('/api/session-prev')) return J({available: false});
  if (path.startsWith('/api/session/')) { const n = path.split('/')[3]; return method === 'GET' ? J(getSession(n)) : J(saveSession(n, body)); }
  if (path === '/api/switch') { const s = saveSession(body?.current || 'home', body); return J({saved_revision: s.revision, target: body?.target, session: getSession(body?.target)}); }
  if (path === '/api/jobs/cancel') return J({status: 'cancelled'});
  if (path.startsWith('/api/jobs/')) { const j = jobs.get(path.split('/')[3]); return j ? J({...j, id: path.split('/')[3]}) : J({detail: 'Unknown job'}, 404); }
  if (path === '/api/clear') return J({cleared: body?.what || 'all'});

  /* config / status with the web flags */
  if (path === '/api/config') { const c = await file(m.routes['GET /api/config'].f, 'json'); return J({...c, platform: 'Browser', workspace: 'Web demo (read-only)', persistent: true, launcher_image: true}); }

  /* SomaTO */
  let mt;
  if ((mt = path.match(/^\/api\/somato\/frame\/([^/]+)$/))) {
    const sid = decodeURIComponent(mt[1]), t = +(body?.time ?? m.notes.somato?.[sid]?.t0_ps ?? 0), f = pickFrame(m, sid, body?.selection, t);
    if (!f) return NA('unknown system'); if (f.error) return J({detail: f.error}, 400); if (f.none) return new Response(null, {status: 204});
    return B(await file(f.file, 'bin'));
  }
  if ((mt = path.match(/^\/api\/somato\/frames\/([^/]+)$/))) { try { return B(await framesBatch(m, decodeURIComponent(mt[1]), body || {})); } catch (e) { return J({detail: String(e.message || e)}, 400); } }
  const somaHit = (kind) => (m.notes.somato_analyze2 || []).find(t => t.status === 'AVAILABLE' && t.sid === body?.sid && t.kind === kind && ['selection_text', 'fit_selection', 'fit', 'feature', 'group_a', 'group_b', 'axis', 'center_method', 'step'].every(k => body?.[k] === undefined || body[k] === null || body[k] === '' || String(body[k]) === String(t.body[k] ?? '')));
  if (path === '/api/somato/rmsd') {
    const sid = body?.sid; const hit = somaHit('rmsd'); const legacy = !body?.selection_text;
    const r = await startJob(hit ? hit.key : (legacy ? `POST /api/somato/rmsd#${sid}` : '#none'), job => {
      const stride = Math.max(1, Math.floor(+body?.stride || 1)), a = body?.start, b = body?.end, res = job.result || job;
      if (res?.records) res.records = res.records.filter(x => x.frame % stride === 0 && (a == null || x.time_ps >= a) && (b == null || x.time_ps <= b));
      return job; });
    return r || NA('RMSD for this selection (recorded: whole system and the per-peptide CA selections shown in the dialog)');
  }
  if (path === '/api/somato/analyze') {   /* replay only the recorded settings (kind + selection + stride 1 + full range); anything else is refused, never answered with a stored result */
    const sid = body?.sid, kind = String(body?.kind || 'rmsf').toLowerCase(), rc = m.notes.somato_analyze?.[sid + '#' + kind], n0 = v => v == null || v === '';
    const same = rc && (body?.selection_text || rc.selection_text) === rc.selection_text && (kind !== 'rmsf' || (body?.fit_selection || rc.fit_selection) === rc.fit_selection) && (+body?.stride || 1) === 1 && n0(body?.start) && n0(body?.end);
    const hit2 = somaHit(kind); if (hit2 && (+body?.stride || 1) === 1 && n0(body?.start) && n0(body?.end)) { const r = await startJob(hit2.key); if (r) return r; }
    if (same) { const r = await startJob('POST /api/somato/analyze#' + sid + '#' + kind); if (r) return r; }
    return NA('this analysis setting (recorded: ' + kind + ' on "' + (rc?.selection_text || '—') + '", stride 1, full range)');
  }
  if (path.startsWith('/api/somato/system/') || path === '/api/somato/load' || path === '/api/somato/from-designs') return NA('editing systems / new analyses');
  if (path.startsWith('/api/somato/display127/mask') || path === '/api/display127/mask') return NA('custom atom selections (use the preset buttons)');

  /* ShowGN */
  if (path === '/api/models') return J(await file(m.routes['GET /api/models'].f, 'json'));
  if (path === '/api/sequences' || path === '/api/sequences126' || path === '/api/sequences127/packet') {
    const base = m.routes['POST /api/sequences126']; if (!base) return NA('sequences (no ShowGN data)');
    const full = await file(base.f, 'json'), ids = (body?.ids || []).map(String), all = m.notes.showgn?.ids || [];
    const table=filterTable(full, ids.length ? ids : all);
    if (path === '/api/sequences127/packet') return B(packTable(table));
    return J(table);
  }
  if (path === '/api/overview') { const ids = (body?.ids || []).map(String); if (m.routes[key] && (!ids.length || sameSet(ids, m.notes.showgn?.ids || []))) return B(await file(m.routes[key].f, 'bin')); return NA('overview of a custom subset'); }
  if (path === '/api/align') { try { return J(await align(m, body || {})); } catch (e) { return J({detail: String(e.message || e)}, 400); } }
  if ((mt = path.match(/^\/api\/compute\/(rmsd|pca)$/))) {   // a recorded job is returned ONLY for exactly the recorded input; any other selection is refused (never a fixed result presented as a new one)
    const rec = m.notes.showgn || {}, ids = (body?.ids || []).map(String);
    if (!(sameSet(ids, rec.ids || []) && String(body?.reference || '') === String(rec.reference || ''))) { try { const rj0 = await file(m.jobs[key], 'json'); const rr = await window.DEMO_R62.compute(mt[1], body, structuredClone(rj0.result)); const jid = 'r62-' + Math.random().toString(36).slice(2); jobs.set(jid, {id: jid, status: 'done', progress: 1, message: 'Complete', result: rr}); return J({id: jid, status: 'queued'}); } catch (e) { if (e.na) return NA(e.message); throw e; } }
    const r = await startJob(key); return r || NA(mt[1].toUpperCase() + ' (not recorded)'); }
  if (path === '/api/showgun/analyze' || path.startsWith('/api/import') || path.startsWith('/api/load/') || path === '/api/python' || path.startsWith('/api/console127') || path === '/api/blast127' || path.startsWith('/api/sequence-space140') || path === '/api/analysis143/combine' || path.startsWith('/api/feedback/') || path.startsWith('/api/workspace121') || path.startsWith('/api/render/') || path.startsWith('/api/export')) return NA(path);
  if (path === '/api/sequences/reference') {
    const raw = String(body?.text || '').trim(), parts = raw.split(/\r?\n/), header = parts[0]?.startsWith('>') ? parts.shift().slice(1) : '';
    const sequence = (header ? parts : [raw]).join('').replace(/\s/g, '').toUpperCase();
    return /^[A-Z-]+$/.test(sequence) ? J({name: header || body?.name || 'Reference', sequence}) : J({detail: 'Invalid FASTA reference.'}, 400);
  }

  /* anything that was recorded verbatim */
  const rec = m.routes[key] || (method === 'GET' ? m.routes[key.replace(/\?.*$/, '')] : null);
  if (rec) return rec.t === 'json' ? J(await file(rec.f, 'json'), rec.s || 200) : B(await file(rec.f, 'bin'), rec.s || 200);
  if (method === 'GET' && /^\/api\/model\/[^/]+\/sequence-detail127$/.test(path)) return J(await file(m.routes[key.replace('/sequence-detail127', '')].f, 'json'));
  return NA(key);
}

window.fetch = async function (input, init = {}) {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  let u; try { u = new URL(raw, location.href); } catch { return realFetch(input, init); }
  const i = u.pathname.indexOf('/api/');
  if (i < 0 || (u.origin !== location.origin)) return realFetch(input, init);
  const path = u.pathname.slice(i), method = (init.method || (typeof input === 'object' && input.method) || 'GET').toUpperCase();
  try { return await route(method, path, u.search, bodyOf(init)); }
  catch (e) { return J({detail: String(e?.message || e)}, 500); }
};
globalThis.IKKI_WEB_DEMO = {version: 1, load};
})();

/* r4: BLAST+ was not available on the recording host, so the recorded CLANS similarity is the k-mer graph; preselect it (the BLAST option stays visible and answers with an explanation) */
(() => { const t = setInterval(() => { const s = document.getElementById('clansSimilarity120'); if (s && !s.dataset.demoPre) { s.dataset.demoPre = '1'; s.value = 'kmer'; s.dispatchEvent(new Event('change', {bubbles: true})); } }, 700); setTimeout(() => clearInterval(t), 600000); })();
