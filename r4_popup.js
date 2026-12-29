/* r4: Data Load information popup (overlay only; the IkkiTosen v2.0.2 UI itself is untouched). Intercepts the launcher entry buttons, shows what the demo data are and how they were made, prefetches the small replay files while the user reads, then lets the original click through. */
(() => {
  const H = {
    adk: {
      title: 'Demo dataset: multistate protein design of E. coli adenylate kinase (AdK)', app: 'ShowGN', btn: '#enterShowGUN',
      img: 'assets/r4/adk_wt_refs.png',
      body: `<h4>Wild type and reference structures</h4>
<ul><li><b>Wild type</b>: <i>Escherichia coli</i> adenylate kinase, 214 residues (included in the 401 sequences as the WT entry).</li>
<li><b>Open reference</b> 4AKE chain A, <b>Closed reference</b> 1AKE chain A (PDB). Domains: CORE 1-29, 60-121, 160-214; NMP 30-59; LID 122-159 (UniProt/HAMAP MF_00235; J Mol Biol 2009).</li></ul>
<pre class="r4seq">MRIILLGAPGAGKGTQAQFIMEKYGIPQISTGDMLRAAVKSGSELGKQAKDIMDAGKLVTDELVIALVKERIAQEDCRNGFLLDGFPRTIPQADAMKEAGINVDYVLEFDVPDELIVDRIVGRRVHAPSGRVYHVKFNPPKVEGKDDVTGEELTTRKDDQEETVRKRLVEYHQMTAPLIGYYSKEAEAGNTKYAKVDGTKPVAEVRADLEKILG</pre>
<h4>How the data were made (only steps that were actually run)</h4>
<div class="r4flow"><span>WT + Open/Closed references</span><i>&rarr;</i><span>Sequence design<br><small>ProteinMPNN, 400 designs</small></span><i>&rarr;</i><span>401 sequences<br><small>400 designs + WT</small></span><i>&rarr;</i><span>Structure prediction<br><small>AlphaFold 3, O / C / U</small></span><i>&rarr;</i><span>1,203 models</span><i>&rarr;</i><span>Precomputed analysis</span></div>
<ul><li><b>Design groups</b> (100 designs each, 25 per mutation-count bin B1-B4): G01 Open-state, G02 Closed-state, G03 Open+Closed (tied), G04 random-mutation control. 37 positions fixed; sampling temperature 0.1-0.5 with a per-residue WT-logit bias to reach the mutation bins. ProteinMPNN exact version: not recorded here (unverified).</li>
<li><b>Prediction</b>: AlphaFold 3 2024.11, MSA-free, custom templates, 10 recycles, 1 sample, seed 101. <b>O</b> = Open template (4AKE), <b>C</b> = Closed template (1AKE), <b>U</b> = no template. O/C/U are input conditions, not the resulting state.</li>
<li><b>Precomputed with the real IkkiTosen v2 server</b> (recorded, replayed here): sequence view, RMSD, structure PCA, CLANS (k-mer graph, 2D/3D), clustering, sequence logo, subset selection; plus ESM2 / UMAP / t-SNE maps computed on the cluster. Settings that were not recorded answer with a clear message.</li></ul>
<p class="r4note">AlphaFold 3 outputs are used under the AlphaFold 3 Output Terms of Use (see AF3_OUTPUT_TERMS_NOTICE.txt). Dataset licence: not yet decided.</p>`
    },
    cctm: {
      title: 'Demo dataset: CCTM designed transmembrane peptide ASVINA, MD trajectories', app: 'SomaTO', btn: '#enterSomaTO',
      img: 'assets/r4/cctm_systems.png', crop: '993/297', caption: 'CA traces of the first displayed frame (frame 1 of 100; source MD frame index 198). One colour per peptide; membrane normal = z. Membrane atoms are not drawn here.',
      body: `<h4>Systems</h4>
<ul><li><b>Parent peptide</b> (designed, not a natural WT): ASVINA, Ser variant, 36 residues per chain.</li>
<li><b>Pentamer</b> (5 peptides) and <b>heptamer</b> (7 peptides) in a PHPC bilayer. GENESIS / CHARMM, 200 ns production.</li></ul>
<h4>How the data were made</h4>
<div class="r4flow"><span>Parent peptide sequence</span><i>&rarr;</i><span>Initial structure / MD system</span><i>&rarr;</i><span>Molecular dynamics<br><small>200 ns</small></span><i>&rarr;</i><span>100 frames<br><small>every 1.99 ns</small></span><i>&rarr;</i><span>Precomputed analysis</span></div>
<ul><li><b>Frames</b>: 100 per system, source MD frame index 198, 397, ... 19,899 (every 199th). One MD frame = 10 ps is <i>inferred</i> from 200 ns / 20,000 frames (the DCD header time is invalid). Peptides were made whole by walking the CA chain; water and ions removed; membrane kept as 22 recorded atoms per lipid (161 lipids, 3,542 atoms; not the full lipid, and no water or ions).</li>
<li><b>Precomputed with the real IkkiTosen v2 server</b>: RMSD (whole system and per peptide), RMSF, hydrogen-bond contacts, peptide-pair centre distance, pore profile. Plus a trajectory analysis dialog (radius of gyration, tilt, contacts, oligomer size) over all readable frames.</li>
<li>Limits: H-bond / oligomer numbers use a distance-only proxy; the replay timeline is stored as 0 - 197.01 ns while the source-time estimate is 1.99 - 199 ns (constant 1.99 ns offset, both systems); the Thr variant (ATVINA) heptamer has no production run and is not included.</li></ul>
<h4>Reduced membrane data</h4>
<p>The membrane uses a reduced lipid data set to keep the web demo download small. Of each lipid only 22 recorded atoms (161 lipids, 3,542 atoms per system) are included, so <b>the hydrocarbon tails are partially omitted</b>. This is a data-set limitation, not a rendering error; no missing atoms are drawn.</p>
<h4>Display</h4>
<p>For several structures and analysis plots at the same time a large monitor (1920 x 1080 or more) is recommended. Smaller screens still work: use the Panels buttons and the plot Style menu to give the 3D view or one plot more room.</p>`
    }
  };
  let modal, active = 'adk', pending = null, confirmed = false, loading = false, arrivalResolve = null;
  const css = document.createElement('style');
  css.textContent = '.r4back{position:fixed;inset:0;background:#0009;z-index:99999;display:flex;align-items:center;justify-content:center}.r4box{background:#0f1726;color:#d7deea;border:1px solid #2a3a55;border-radius:10px;width:min(960px,94vw);max-height:92vh;display:flex;flex-direction:column;font:13px/1.5 system-ui,sans-serif}.r4head{padding:12px 18px;border-bottom:1px solid #2a3a55;font-weight:600;font-size:15px}.r4tabs{display:flex;gap:6px;padding:8px 18px 0}.r4tabs button{background:#16223a!important;color:#b9c6dd!important;opacity:1!important;border:1px solid #2a3a55;border-radius:6px 6px 0 0;padding:6px 12px;cursor:pointer}.r4tabs button.on{background:#223760!important;color:#fff!important}.r4body{padding:10px 18px;overflow:auto;flex:1}.r4body h4{margin:12px 0 4px;color:#9fc2ff}.r4body img{max-width:100%;border:1px solid #2a3a55;border-radius:6px;background:#0b1220}.r4seq{white-space:pre-wrap;word-break:break-all;background:#0b1220;padding:6px 8px;border-radius:6px;font-size:11px}.r4flow{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0}.r4flow span{background:#16223a;border:1px solid #2f4468;border-radius:6px;padding:5px 8px;text-align:center}.r4flow small{color:#93a4c0}.r4note{color:#93a4c0;font-size:12px}.r4foot{display:flex;align-items:center;gap:10px;padding:10px 18px;border-top:1px solid #2a3a55}.r4foot .st{flex:1;color:#93a4c0;font-size:12px}.r4foot button{padding:7px 16px;border-radius:6px;border:1px solid #3a4f78;background:#16223a!important;color:#dbe6ff!important;opacity:1!important;cursor:pointer}.r4foot button.go{background:#2c5bd0!important;border-color:#4a76e8;color:#fff!important}.r4foot button:disabled{opacity:.5;cursor:default}';
  css.textContent += '.r4foot .st.err{color:#ff8f8f}.r4img{overflow:hidden;border:1px solid #2a3a55;border-radius:6px;background:#0b1220}.r4img img{display:block;width:100%;border:0;border-radius:0}[data-theme="light"] .r4back{background:#2a334466}[data-theme="light"] .r4box{background:#fff;color:#1c2433;border-color:#c7d0de}[data-theme="light"] .r4head,[data-theme="light"] .r4foot{border-color:#d5dcea}[data-theme="light"] .r4tabs button{background:#eef2f9!important;color:#34425a!important;border-color:#c7d0de}[data-theme="light"] .r4tabs button.on{background:#dbe6ff!important;color:#0f2a66!important}[data-theme="light"] .r4body h4{color:#2a5db0}[data-theme="light"] .r4seq,[data-theme="light"] .r4body img,[data-theme="light"] .r4img{background:#f4f6fb;border-color:#c7d0de}[data-theme="light"] .r4flow span{background:#eef2f9;border-color:#c7d0de}[data-theme="light"] .r4flow small,[data-theme="light"] .r4note,[data-theme="light"] .r4foot .st{color:#53627c}[data-theme="light"] .r4foot button{background:#eef2f9!important;color:#1c2433!important;border-color:#b6c2d8}[data-theme="light"] .r4foot button.go{background:#2c5bd0!important;color:#fff!important;border-color:#2c5bd0}[data-theme="light"] .r4foot .st.err{color:#b3261e}';
document.head.append(css);
  const st = () => (modal && modal.querySelector('.st')) || {textContent:'',classList:{add(){},remove(){}}};   /* R10: modal closed while prefetch is still running -> harmless no-op target */
  async function prefetch() {   // really fetches (replayed API); nothing is replaced until the user presses Load
    const t0 = performance.now(); let n = 0, bytes = 0;
    const one = async (u, o) => { try { const r = await fetch(u, o); const b = await r.clone().arrayBuffer(); n++; bytes += b.byteLength; } catch (e) {} };
    {const _s=st();if(_s)_s.textContent = 'Prefetching data files...';} if (modal) modal.querySelector('.go').disabled = true;
    await Promise.all([one('/api/models?limit=20000&offset=0'), one('/api/somato/systems'), one('assets/r4/adk_wt_refs.png'), one('assets/r4/cctm_systems.png')]);
    window.__r4Prefetch = {files: n, bytes, ms: Math.round(performance.now() - t0)};
    const go = modal && modal.querySelector('.go');
    if (n < 4) { if (go) { go.disabled = false; go.dataset.retry = '1'; go.textContent = 'Retry'; go.focus(); } {const _s=st();if(_s)_s.textContent = 'Could not fetch the demo data files (' + n + ' of 4 reachable). Check the connection and press Retry.';} st()?.classList.add('err'); return; }
    if (go) { go.disabled = false; delete go.dataset.retry; go.textContent = 'Load Demo Data (' + H[active].app + ')'; if (modal && !modal.contains(document.activeElement) || document.activeElement === document.body) go.focus(); } st()?.classList.remove('err');
    {const _s=st();if(_s)_s.textContent = 'Ready: ' + n + ' files, ' + (bytes / 1e6).toFixed(1) + ' MB prefetched in ' + window.__r4Prefetch.ms + ' ms. Nothing is loaded until you press Load.';}
  }
  function render() {
    const d = H[active];
    modal.querySelector('.r4head').textContent = d.title;
    modal.querySelectorAll('.r4tabs button').forEach(b => b.classList.toggle('on', b.dataset.k === active));
    modal.querySelector('.r4body').innerHTML = (d.crop ? '<div class="r4img" style="aspect-ratio:' + d.crop + '"><img alt="structures contained in the demo" src="' + d.img + '"></div><p class="r4note">' + d.caption + '</p>' : '<img alt="structures contained in the demo" src="' + d.img + '">') + d.body;
    modal.querySelector('.go').textContent = 'Load Demo Data (' + d.app + ')';
  }
  function close() { if (loading) return; modal?.remove(); modal = null; pending = null; if(arrivalResolve){const resolve=arrivalResolve;arrivalResolve=null;resolve(null);} }
  function open(k) {
    active = k; if (modal) modal.remove();
    modal = document.createElement('div'); modal.className = 'r4back'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Demo data information');
    modal.innerHTML = '<div class="r4box"><div class="r4head"></div><div class="r4tabs"><button data-k="adk">AdK (ShowGN)</button><button data-k="cctm">CCTM (SomaTO)</button></div><div class="r4body"></div><div class="r4foot"><span class="st"></span><span class="r4note">Demo dataset (unchanged since r4) &middot; Precomputed analysis &middot; App build ' + (document.querySelector('meta[name=ikki-build]')?.content || 'r9') + '</span><button class="cancel">Cancel</button><button class="go primary"></button></div></div>';
    document.body.append(modal); render();
    modal.querySelectorAll('.r4tabs button').forEach(b => b.onclick = () => { active = b.dataset.k; render(); });
    modal.querySelector('.cancel').onclick = close;
    modal.onclick = e => { if (e.target === modal) close(); };
    modal.querySelector('.go').onclick = () => { if (loading) return; if (modal.querySelector('.go').dataset.retry) { prefetch(); return; } loading = true; modal.querySelector('.go').disabled = true; st().textContent = 'Loading...'; const btn = document.querySelector(H[active].btn); confirmed = true; modal.remove(); modal = null; loading = false; if(arrivalResolve){const resolve=arrivalResolve;arrivalResolve=null;confirmed=false;resolve(active==='cctm'?'somato':'showgun');return;} if (btn) btn.click(); else confirmed = false; };
    prefetch(); modal.querySelector('.go').focus();
  }
  window.IKKI_DEMO_CONFIRM_LOAD=target=>new Promise(resolve=>{if(modal)close();arrivalResolve=resolve;open(target==='somato'?'cctm':'adk');});
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && modal) close(); });
  document.addEventListener('click', e => {
    const b = e.target.closest?.('#enterShowGUN,#enterSomaTO'); if (!b) return;
    if (b.classList.contains('opening-hit321')) return; // New opening animates before the existing explicit confirmation.
    if (confirmed) { confirmed = false; return; }
    e.stopImmediatePropagation(); e.preventDefault(); open(b.id === 'enterSomaTO' ? 'cctm' : 'adk');
  }, true);
})();
