/* 1.0.24 UI/performance polish: collapsible inspector, sequence/structure
   visibility rules, synchronized sequence ribbons, and publication snapshot. */
import {$,toast} from './common.js';
import {installSnapshot124} from './snapshot124.js?v=61';
const safe=fn=>(...a)=>Promise.resolve().then(()=>fn(...a)).catch(e=>{if(e?.name!=='AbortError')toast(e?.message||String(e))});
export function enhanceShowGUN124(ctrl){
 const root=ctrl.root,s=ctrl.s,work=root.querySelector('.workbench.showgun121'),center=root.querySelector('.center'),nav=root.querySelector('.inspector-tabs121');
 if(!work||!center||!nav)return;
 root.classList.add('showgun124');s.inspectorOpen124=s.inspectorOpen124!==false;
 // A closed inspector genuinely gives its width back to MainViewWindow. A
 // compact reopen control remains in the same top view row.
 const reopen=document.createElement('button');reopen.id='openInspector124';reopen.className='open-inspector124';reopen.textContent='☰';reopen.title='Open Data / Display / Analysis';
 const toolbar=center.querySelector('.main-views121')||center.querySelector('.toolbar');toolbar?.prepend(reopen);
 function setInspectorOpen(open,tab=s.sidebarTab121||'data'){
  s.inspectorOpen124=!!open;work.classList.toggle('inspector-closed124',!open);reopen.hidden=!!open;
  if(open){ctrl.setInspector121?.(tab||'data');}
  else{for(const p of root.querySelectorAll('.inspector-pane121'))p.hidden=true;nav.querySelectorAll('button').forEach(b=>b.classList.remove('active'));}
  ctrl.viewer?.request?.();ctrl.sequenceGrid113?.draw?.();ctrl.plot?.draw?.();ctrl.changed();
 }
 reopen.onclick=()=>setInspectorOpen(true,s.sidebarTab121||'data');
 // Capture before legacy onclick: pressing the active left tab again closes it.
 nav.addEventListener('click',e=>{const b=e.target.closest('button[data-inspector]');if(!b)return;if(s.inspectorOpen124&&b.classList.contains('active')){e.preventDefault();e.stopImmediatePropagation();setInspectorOpen(false,b.dataset.inspector);}}, {capture:true,signal:ctrl.signal});
 // Legacy handlers still open inactive tabs. Observe and remove the closed class.
 nav.addEventListener('click',e=>{const b=e.target.closest('button[data-inspector]');if(!b)return;requestAnimationFrame(()=>{if(b.classList.contains('active')){s.inspectorOpen124=true;work.classList.remove('inspector-closed124');reopen.hidden=true;}})},{signal:ctrl.signal});
 setInspectorOpen(s.inspectorOpen124,s.sidebarTab121||'data');

 // SequenceAnalysis belongs to Analysis / Sequence, never Display.
 const seqOpts=root.querySelector('.seq-options'),seqTools=root.querySelector('.sequence-tools121');if(seqOpts&&seqTools&&!seqTools.contains(seqOpts))seqTools.append(seqOpts);
 const seqConsensus=root.querySelector('#sequenceConsensus107 h4');if(seqConsensus)seqConsensus.textContent='Pick up position';
 const progress=$('loadProgress114');const sidebar=root.querySelector('.sidebar');if(progress&&sidebar)sidebar.append(progress);
 const seqTitle=$('sequenceTitle');if(seqTitle&&/^Consensus/.test(seqTitle.textContent||''))seqTitle.textContent=(seqTitle.textContent||'').replace(/^Consensus/,'Pick up position');
 // Main Sequence is already the complete sequence matrix; structure ribbons
 // only appear for Compare/Overlay/Gallery.
 function viewVisibility(){const ribbons=$('viewRibbons121');if(ribbons)ribbons.hidden=!!s.sequenceActive;reopen.classList.toggle('sequence-main124',!!s.sequenceActive);}
 const oldUI=ctrl.sequenceUI?.bind(ctrl);if(oldUI)ctrl.sequenceUI=()=>{oldUI();viewVisibility()};
 const oldSwitch=ctrl.switchView114?.bind(ctrl);if(oldSwitch)ctrl.switchView114=async(...a)=>{const out=await oldSwitch(...a);viewVisibility();return out};
 if(ctrl.sequenceGrid113)ctrl.sequenceGrid113.nameWidth=132;
 viewVisibility();
 installSnapshot124(ctrl);
}
