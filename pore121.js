import {$,api,esc,toast} from './common.js';
import {decode} from './geometry.js';
export function profileFor121(result,id,frame=null){
 if(!result?.profiles)return null;
 if(result.system){if(result.system!==id||frame===null)return null;return result.profiles[String(frame)]||null;}
 return result.profiles[id]||null;
}
export function enhancePore121(ctrl,isSoma=false){
 ctrl.s.poreVisible121=ctrl.s.poreVisible121!==false;
 const viewport=ctrl.root.querySelector('.viewport'),legend=document.createElement('div');legend.className='pore-legend121';legend.hidden=true;
 legend.innerHTML='<label class="inline"><input type="checkbox" checked> Pore surface</label><span data-pore-status></span><span class="pore-radius-scale121"></span><small data-pore-range></small>';
 viewport.append(legend);
 const check=legend.querySelector('input');check.checked=ctrl.s.poreVisible121;
 function updateLegend(){
  if(ctrl.closed)return;
  const r=ctrl.poreResult121;legend.hidden=!r||!!ctrl.s.sequenceActive||ctrl.s.drawingHidden||ctrl.s.hidden;
  if(!r)return;
  const visible=(ctrl.viewer.models||[]).filter(m=>m.meta.pore121?.count),rr=visible.map(m=>m.meta.pore121);
  legend.querySelector('[data-pore-status]').textContent=(r.kind||'pore').toUpperCase()+' / '+(visible.length?visible.length+' structure(s)':'No matched 3D profile in this view');
  legend.querySelector('[data-pore-range]').textContent=rr.length?ctrl.poreColorRange121[0].toFixed(2)+' - '+ctrl.poreColorRange121[1].toFixed(2)+' \u00c5 radius / shared scale':Object.values(r.profiles||{}).some(p=>(p.profile||p).some?.(q=>q.center_A))?'Choose the matching structure / analysed frame.':'Radius plot available; 3D centerline coordinates are required to place a pore.';
 }
 const rebuild=()=>{ctrl.meshCache114?.clear();return isSoma?ctrl.requestFrame():ctrl.rebuild(false)};
 check.onchange=()=>{ctrl.s.poreVisible121=check.checked;rebuild().catch(e=>toast(e.message));ctrl.changed();};
 const oldBuild=ctrl.worker.build.bind(ctrl.worker);
 ctrl.worker.build=async(buffer,options={},...args)=>{
  const p=decode(buffer),id=p.meta.id;const entry=profileFor121(ctrl.poreResult121,id,isSoma?p.meta.frame:null);
  // A raw-coordinate profile cannot be attached to atom-wise reimaged positions.
  const coordinateMatch=!isSoma||!p.meta.pbc_mode||p.meta.pbc_mode==='raw';
  const own={...options,poreColorRange121:ctrl.poreColorRange121,hiddenChains121:ctrl.s.hiddenChains121?.[id]||[],pore121:!options.skipPore121&&ctrl.s.poreVisible121&&coordinateMatch?(entry?.profile||entry):null};
  return oldBuild(buffer,own,...args);
 };
 async function useResult(r,refresh=true){
  if(!r?.profiles)return;
  let lo=Infinity,hi=-Infinity;for(const entry of Object.values(r.profiles))for(const p of entry.profile||entry){if(Number.isFinite(p.radius_A)&&p.radius_A>=0){lo=Math.min(lo,p.radius_A);hi=Math.max(hi,p.radius_A);}}ctrl.poreColorRange121=[lo,hi];
  ctrl.poreResult121=r;ctrl.s.poreAnalysis121=r.id;ctrl.s.poreVisible121=true;check.checked=true;
  if(!isSoma){
   ctrl.profileResult110=r;ctrl.s.axes=['pore_min_A'];ctrl.tabs();ctrl.refreshPlot();
   ctrl.onStructureResult121?.(r);
  }
  if(refresh)await rebuild();updateLegend();
 }
 if(isSoma){const old=ctrl.showAnalysis.bind(ctrl);ctrl.showAnalysis=(r,...a)=>{const v=old(r,...a);if(r?.profiles)useResult(r).catch(e=>toast(e.message));return v;};}
 else{const old=ctrl.applyResult.bind(ctrl);ctrl.applyResult=async(r,...a)=>{const v=await old(r,...a);if(r?.profiles)await useResult(r);return v;};}
 function checkDeleted(){
  const r=ctrl.poreResult121;if(!r)return;
  const exists=isSoma?(ctrl.s.analysisHistory||[]).some(h=>h.id===r.id):(ctrl.s.applied||[]).includes(r.id);
  if(!exists){ctrl.poreResult121=null;ctrl.s.poreAnalysis121=null;legend.hidden=true;ctrl.meshCache114?.clear();Promise.resolve().then(rebuild).catch(e=>toast(e.message));}
 }
 const history=ctrl.renderHistory?.bind(ctrl);if(history)ctrl.renderHistory=(...a)=>{const v=history(...a);checkDeleted();return v;};
 ctrl.root.addEventListener('click',e=>{if(e.target.closest('.kill-analysis'))setTimeout(checkDeleted,200)},{signal:ctrl.signal});
 const previous=ctrl.viewer.onAfterDraw;ctrl.viewer.onAfterDraw=v=>{previous?.(v);updateLegend();};
 const init=ctrl.init.bind(ctrl);ctrl.init=async()=>{await init();if(ctrl.s.poreAnalysis121)try{await useResult(await api('/api/analysis/'+ctrl.s.poreAnalysis121))}catch(e){ctrl.s.poreAnalysis121=null;toast('Previous pore result could not be restored: '+e.message);}};
 const clear=ctrl.clear?.bind(ctrl);if(clear)ctrl.clear=async()=>{const v=await clear();checkDeleted();return v;};
 if(isSoma){const host=ctrl.root.querySelector('#somaAnalysisHistory');if(host){const observer=new MutationObserver(checkDeleted);observer.observe(host,{childList:true});ctrl.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});}}
 ctrl.usePoreResult121=useResult;
}
