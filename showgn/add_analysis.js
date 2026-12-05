// "Add analysis" is the one place to choose a sequence analysis (CLANS, Sequence logo, Consensus_diff, ESM-PCA / tSNE / UMAP).
// The ESM controls (formerly a separate "ESM Sequence Space" block in the Analysis tab) now live inside the Add analysis block and
// appear only while an ESM analysis is selected.  Nothing is rewritten: the existing nodes are moved and the existing handlers are wrapped.
const ESM=[['esm_pca','pca','ESM-PCA'],['esm_tsne','tsne','ESM-tSNE'],['esm_umap','umap','ESM-UMAP']];
const MISSING=/No module named '?(torch|transformers|umap|umap_learn|sklearn)'?|requires optional packages|PLM backend/i;
const HOWTO='ESM needs the optional packages torch and transformers (UMAP also needs umap-learn). They are not installed in this IkkiTosen environment. '
  +'Open Analysis > Add analysis > ESM-PCA and press "Install PLM backend" (needs about 8 GB of free disk), or run: python -m pip install torch transformers umap-learn';
export function installAddAnalysis(ctrl){
  const e=ctrl.esm143, root=ctrl.root;
  const kind=root.querySelector('#sequenceComputeKind126'), flow=kind?.closest('.sequence-compute126'), compute=root.querySelector('#computeSequence126');
  if(!e||!kind||!flow||!compute) return;
  const controls=e.controls;
  // 1. error text that says what is missing and how to get it (also used by the toast in sequence_space140.js)
  e.explain=err=>{ const m=String(err?.message||err||''); if(!MISSING.test(m)) return err; const x=new Error(HOWTO); x.name=err?.name||'Error'; x.plm=true; return x; };
  // 2. the old block's own title and method buttons are redundant; the main Compute button runs it
  controls.querySelector(':scope > h3')?.remove(); controls.querySelector('.esm-methods140')?.remove();
  controls.querySelector('#esmCompute140')?.classList.add('legacy-compute126');
  controls.classList.remove('section'); controls.classList.add('esm-options143'); controls.hidden=true;
  (kind.closest('.flow-block132[data-flow132="add"]')||flow).append(controls);   // parameters sit right under the selector, inside Add analysis
  // 3. the selector lists every analysis
  for(const [value,,label] of ESM){ if(![...kind.options].some(o=>o.value===value)){ const o=document.createElement('option'); o.value=value; o.textContent=label; kind.append(o); } }
  const tabFor=m=>root.querySelector(`[data-esm-tab140="${m}"]`);
  const isEsm=()=>ESM.some(([v])=>v===kind.value);
  const methodOf=()=>ESM.find(([v])=>v===kind.value)[1];
  const showOptions=()=>{
    controls.hidden=!isEsm();
    if(isEsm()){
      root.querySelectorAll('[data-suite-controls]').forEach(n=>n.hidden=true);
      tabFor(methodOf())?.click();                       // existing handler: opens the ESM view and records the method
    } else {
      e.panel.hidden=true; root.querySelectorAll('[data-esm-tab140]').forEach(b=>b.classList.remove('active'));
    }
  };
  // wrap the handlers installed earlier (showgun126 / release138): ESM kinds are ours, the rest go through unchanged
  const wrap=(node,prop)=>{ const old=node[prop]; node[prop]=function(...a){ if(isEsm()){ showOptions(); return; } if(controls) controls.hidden=true; e.panel.hidden=true; return old?.apply(this,a); }; };
  wrap(kind,'onchange'); wrap(root.querySelector('#addSequence126'),'onclick');
  const oldCompute=compute.onclick;
  compute.onclick=function(...a){ if(!isEsm()) { e.panel.hidden=true; controls.hidden=true; return oldCompute?.apply(this,a); }
    showOptions(); return controls.querySelector('#esmCompute140').click(); };
  // selecting an ESM tab under the view also selects it here
  for(const [value,m] of ESM) tabFor(m)?.addEventListener('click',()=>{ if(kind.value!==value){ kind.value=value; } controls.hidden=false; root.querySelectorAll('[data-suite-controls]').forEach(n=>n.hidden=true); },{signal:ctrl.signal});
  // the other suite tabs (CLANS / Sequence logo) switch the selector back so the parameter area always matches the view
  root.querySelectorAll('[data-suite-tab120]').forEach(b=>b.addEventListener('click',()=>{ if(isEsm()){ const v=b.dataset.suiteTab120; if([...kind.options].some(o=>o.value===v)) kind.value=v; controls.hidden=true; e.panel.hidden=true; } },{signal:ctrl.signal}));
  // 4. a failed run says what to do; the state block offers the install button when packages are missing
  const actions=e.panel.querySelector('.esm-state143 .st-actions');
  if(actions){
    const b=document.createElement('button'); b.type='button'; b.className='st-install143'; b.textContent='Install PLM backend'; b.hidden=true; actions.append(b);
    b.onclick=()=>controls.querySelector('#esmInstall140')?.click();
    e.panel.addEventListener('esm-state',ev=>{ b.hidden=!(ev.detail.state==='error'&&MISSING.test(ev.detail.message||'')||/not installed in this IkkiTosen/.test(ev.detail.message||'')); },{signal:ctrl.signal});
  }
  // "Check backend" reports what is missing in words, not only OK/missing
  const status=controls.querySelector('#esmStatus140'), check=controls.querySelector('#esmCheck140');
  if(status&&check) new MutationObserver(()=>{ if(/missing/.test(status.textContent)&&!/Install PLM backend/.test(status.textContent)) status.textContent+=' - press "Install PLM backend" to add what is missing.'; }).observe(status,{childList:true,characterData:true,subtree:true});
}
