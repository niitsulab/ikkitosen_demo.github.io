// SomaTO Analysis tab (left): Add analysis in compact form (2A, design 03 3.3), parameter drafts per analysis (A-3.1) and history buttons tied to ids (A-3.2).
import {ensureUi} from './ui_state.js';

/** hide the explanatory text and the duplicate button row of `.extension-tools` without removing them: the "Add analysis..." dialog clicks the originals */
export function compactExtensionTools(root){
  for(const tools of root.querySelectorAll('.extension-tools')){
    tools.dataset.compact='true';
    for(const b of tools.querySelectorAll('#addAnalysis,#getTemplate,#importAnalysis')) b.tabIndex=-1;
  }
  for(const b of root.querySelectorAll('.analysis-add143')) b.classList.add('analysis-add');
}

const readRaw=box=>Object.fromEntries([...box.querySelectorAll('[data-param]')].map(i=>[i.dataset.param,i.type==='checkbox'?i.checked:i.value]));
const writeRaw=(box,raw)=>{ for(const i of box.querySelectorAll('[data-param]')){ const v=raw?.[i.dataset.param]; if(v===undefined) continue; if(i.type==='checkbox') i.checked=!!v; else i.value=String(v); } };

/** values typed into an imported analysis' form survive switching to another analysis and back (and reloads: they are stored in the workspace state) */
export function installAnalysisDrafts(ctrl){
  const root=ctrl.root,kind=root.querySelector('#somaAnalysisKind'),fields=root.querySelector('#somaPluginParameters143 > div'); if(!kind||!fields) return;
  const drafts=ensureUi(ctrl).analysisDrafts;
  let restoring=false;
  const save=()=>{ if(restoring||!kind.value.startsWith('plugin:')||!fields.querySelector('[data-param]')) return; drafts[kind.value]=readRaw(fields); ctrl.changed(); };
  fields.addEventListener('input',save); fields.addEventListener('change',save);
  kind.addEventListener('change',()=>{ ctrl.s.analysisKind143=kind.value; ctrl.changed(); });   // the selected analysis is restored after a reload (it was only stored by Compute before)
  const mo=new MutationObserver(()=>{        // the form is re-rendered from the defaults whenever the analysis changes: put the draft back
    const d=drafts[kind.value]; if(!d||!kind.value.startsWith('plugin:')) return;
    restoring=true; try{ writeRaw(fields,d); }finally{ restoring=false; }
  });
  mo.observe(fields,{childList:true}); ctrl.signal.addEventListener('abort',()=>mo.disconnect());
}
