import {$} from './common.js';
import {enhanceImport120} from './import120.js';
import {enhanceEnsemble120} from './ensemble120.js?v=62&r=3';
export function enhanceShowGUN120(ctrl){
 enhanceImport120(ctrl);
 const toolbar=ctrl.root.querySelector('.center>.toolbar'),axis=$('galleryAxes117'),gallery=toolbar.querySelector('[data-view="gallery"]'),xyz=$('galleryXYZ117');
 if(axis){axis.classList.add('axisbar120');toolbar.after(axis);}
 const actions=document.createElement('div');actions.className='view-actions120';
 for(const id of ['focusInput','resetView','syncRotation','redraw']){const e=$(id);if(e)actions.append(id==='syncRotation'?e.closest('label'):e);}
 toolbar.after(actions);
 if(xyz){xyz.textContent='Analysis space';toolbar.insertBefore(xyz,gallery.nextSibling);xyz.addEventListener('click',()=>{ctrl.suite120?.leave();ctrl.s.sequenceActive=false;ctrl.s.mode='gallery';ctrl.sequenceUI();},{capture:true,signal:ctrl.signal});}
 if($('galleryNative117'))$('galleryNative117').hidden=true;
 gallery.textContent='3D Structures';gallery.addEventListener('click',()=>{ctrl.s.galleryLayout117='native';},{capture:true,signal:ctrl.signal});
 enhanceEnsemble120(ctrl);
 const oldVariables=ctrl.variables.bind(ctrl);ctrl.variables=()=>{for(const r of ctrl.rows){let ex=ctrl.extra.get(r.id)||{};for(const [k,v] of Object.entries(r))if(Number.isFinite(v)&&!['atoms','residues','protein_residues'].includes(k)&&!Object.hasOwn(ex,k))ex[k]=v;ctrl.extra.set(r.id,ex);}oldVariables();};
 const oldCatalog=ctrl.catalog.bind(ctrl);ctrl.catalog=async()=>{await oldCatalog();ctrl.suite120?.invalidate();};
 const oldClear=ctrl.clear.bind(ctrl);ctrl.clear=async()=>{const what=$('clearChoice').value;const cleared=await oldClear();if(cleared===false)return false;ctrl.suite120?.invalidate();if(['analyses','all'].includes(what))ctrl.suite120?.clear();return cleared;};
}
