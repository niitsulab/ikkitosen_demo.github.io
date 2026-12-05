/* Validated selection expressions, independent representation layers, bounded mesh memory. */
import {$,api,esc,toast} from './common.js';
import {decode} from './geometry.js';
const safe=f=>(...a)=>Promise.resolve().then(()=>f(...a)).catch(e=>{if(e.name!=='AbortError')toast(e.message)});
const WATER=new Set(['HOH','WAT','SOL','TIP3','TIP3P','TIP4','TIP4P','SPC','SPCE','OPC','OPC3']);
const IONS=new Set(['NA','SOD','CL','CLA','K','POT','MG','CAL','CA','ZN','FE','FE2','FE3','MN','CU','CU1','CU2','LI','RB','CS','F','BR','IOD','I']);
const LIPIDS=new Set(['POPC','POPE','POPG','POPS','POPA','POPI','PIP','PIP2','PIP3','DPPC','DOPC','DOPE','DOPS','DOPG','DOPA','DMPC','DLPC','DMPG','DSPC','DPPE','DPPG','DSPE','PSM','SM','CHOL','CHL1','CHL','CER','CER1','CER2','DAG','TAG','GM1','GM3','CARD','CDL2','DPHPC','DHPC','DLPE','DLPG','DVPC','DVPE','DVPG','SOPC','SOPE','SOPS']);
function componentIndices127(p,selection){
 const q=String(selection||'').trim().toLowerCase();if(!['all','protein','water','ions','lipid'].includes(q))return null;
 const a=p.arrays,m=p.meta,rs=m.residue_table||[],names=m.atom_names||[],els=m.elements||[],out=[];if(q==='all')return Array.from({length:m.atoms},(_,i)=>i);
 for(let i=0;i<m.atoms;i++){const r=rs[a.atom_res[i]]||{},rn=String(r.name||'').toUpperCase(),el=String(els[a.element[i]]||'').toUpperCase(),an=String(names[a.atom_name[i]]||'').toUpperCase();let yes=false;
  if(q==='protein')yes=!!r.protein;
  else if(q==='water')yes=WATER.has(rn)&&(el==='O'||an==='O'||an==='OW'||an==='OH2');
  else if(q==='ions')yes=IONS.has(rn);
  else if(q==='lipid'){
   if(LIPIDS.has(rn))yes=true;
   else if(!r.protein&&!WATER.has(rn)&&!IONS.has(rn)){
    // Generic phospholipid fallback from residue atom composition.
    const ri=a.atom_res[i],idx=[];for(let k=0;k<m.atoms;k++)if(a.atom_res[k]===ri)idx.push(k);
    let np=0,nc=0;for(const k of idx){const ee=String(els[a.element[k]]||'').toUpperCase();if(ee==='P')np++;if(ee==='C')nc++;}yes=np>=1&&nc>=6;
   }
  }
  if(yes)out.push(i);
 }return out;
}
export function installDisplay127(ctrl,isSoma=false){
 const host=isSoma?ctrl.root.querySelector('#somaRepresentation')?.closest('.section'):$('displayPane121');if(!host)return;
 const s=ctrl.s;s.displayLayers127=Array.isArray(s.displayLayers127)?s.displayLayers127.slice(0,12):[];s.baseVisible127??=true;
 const panel=document.createElement('section');panel.className='section layers127';panel.innerHTML=`<h3>Representations</h3><label class="inline"><input data-base type="checkbox"> Base structure</label><label>Selection language<select data-lang><option value="vmd">VMD selection</option><option value="pymol">PyMOL selection</option></select></label><input data-expr class="full" value="protein" aria-label="Atom selection"><div class="two"><label>Style<select data-rep><option value="cartoon">Cartoon</option><option value="sticks">Licorice</option><option value="spheres">Spheres</option><option value="surface">Accessible surface</option></select></label><label>Colour<input data-color type="color" value="${isSoma?'#42cce7':'#a58aea'}"></label></div><label>Opacity<input data-alpha type="range" min="0.1" max="1" step="0.1" value="0.65"></label><button data-add class="full">Add representation</button><div data-layers></div><small>Selection syntax only, not VMD/Tcl or PyMOL scripts. Surface = solvent-accessible envelope (probe 1.4 Å). At most 12 added layers.</small><label class="inline" data-pore-row hidden><input data-pore type="checkbox"> Pore surface</label>`;
 const side=host.querySelector('.sidechain126');if(side)side.after(panel);else host.prepend(panel);
 const masks=new Map();let maskBytes=0;const invalidate=async()=>{ctrl.meshCache114?.clear();ctrl.fitCache114?.clear();ctrl.changed();await (isSoma?ctrl.requestFrame():ctrl.rebuild(false));};
 function rows(){const h=panel.querySelector('[data-layers]');h.replaceChildren();panel.querySelector('[data-base]').checked=s.baseVisible127;for(const [i,l]of s.displayLayers127.entries()){const r=document.createElement('div');r.className='layer-row127';const c=document.createElement('input');c.type='checkbox';c.checked=l.enabled!==false;c.setAttribute('aria-label','Enable '+l.representation+' '+l.selection);const t=document.createElement('span');t.textContent=l.representation+' / '+l.selection;t.title=l.language+': '+l.selection;const del=document.createElement('button');del.textContent='×';del.title='Delete representation';c.onchange=safe(async()=>{l.enabled=c.checked;await invalidate()});del.onclick=safe(async()=>{s.displayLayers127.splice(i,1);rows();await invalidate()});r.append(c,t,del);h.append(r);} }
 panel.querySelector('[data-base]').onchange=safe(async e=>{s.baseVisible127=e.target.checked;await invalidate()});
 panel.querySelector('[data-add]').onclick=safe(async()=>{if(s.displayLayers127.length>=12)throw Error('At most 12 added layers; remove or edit an existing layer.');const selection=panel.querySelector('[data-expr]').value.trim();if(!selection||selection.length>2000)throw Error('Enter a selection expression (up to 2,000 characters).');const language=panel.querySelector('[data-lang]').value,rep=panel.querySelector('[data-rep]').value,id=isSoma?null:(s.focus||ctrl.viewer.models[0]?.meta.id||ctrl.rows.find(r=>r.atoms>0)?.id);if(id)await api('/api/display127/mask',{id,selection,language},{signal:ctrl.signal});const hex=panel.querySelector('[data-color]').value;s.displayLayers127.push({selection,language,representation:rep,color:hex,opacity:+panel.querySelector('[data-alpha]').value,enabled:true});rows();await invalidate();});
 const oldBuild=ctrl.worker.build.bind(ctrl.worker);ctrl.worker.build=async(buffer,options={},...rest)=>{const live=s.displayLayers127.filter(l=>l.enabled!==false);if(!live.length&&s.baseVisible127)return oldBuild(buffer,options,...rest);const p=decode(buffer),id=p.meta.id,layers=[];for(const l of live){const local=isSoma?componentIndices127(p,l.selection):null;let indices=local;const key=id+'|'+p.meta.frame+'|'+p.meta.selection+'|'+p.meta.language+'|'+l.language+'|'+l.selection;if(indices===null){if(masks.has(key)){indices=masks.get(key);masks.delete(key);masks.set(key,indices);}else if(isSoma){const reply=await api('/api/somato/display127/mask',{sid:p.meta.baseId||id,time:p.meta.time,base_selection:p.meta.selection,base_language:p.meta.language,selection:l.selection,language:l.language},{signal:ctrl.signal});indices=reply.indices;}else{const reply=await api('/api/display127/mask',{id,selection:l.selection,language:l.language},{signal:ctrl.signal});indices=reply.indices;}}
  if(!masks.has(key)&&indices!==null&&local===null){const bytes=indices.length*8;masks.set(key,indices);maskBytes+=bytes;while((maskBytes>16*1024*1024||masks.size>24)&&masks.size>1){const k=masks.keys().next().value;maskBytes-=masks.get(k).length*8;masks.delete(k);}}
  // Solvent is often tens of thousands of oxygen spheres. During playback keep a
  // deterministic, spatially representative subset so geometry generation does not
  // dominate the trajectory frame rate. Pausing redraws the full requested layer.
  if(options.fastPlayback&&String(l.selection||'').trim().toLowerCase()==='water'&&indices?.length>4000){const step=Math.ceil(indices.length/4000);indices=indices.filter((_,i)=>i%step===0);}
  layers.push({...l,...(ctrl.layerColor127?.(l,options.index)||{}),indices});}   // E3: System colour for identity-coloured layers (somato/color.js)
  return oldBuild(buffer,{...options,layers127:layers,baseVisible127:s.baseVisible127},...rest);};
 const pore=panel.querySelector('[data-pore]');pore.onchange=safe(async()=>{s.poreVisible121=pore.checked;const old=ctrl.root.querySelector('#poreVisible121');if(old)old.checked=pore.checked;await invalidate()});
 function updatePore(){const available=!!ctrl.poreResult121||!!ctrl.profileResult110||!!ctrl.currentAnalysis?.profiles;panel.querySelector('[data-pore-row]').hidden=!available;pore.checked=s.poreVisible121!==false;}
 const afterDraw=ctrl.viewer.onAfterDraw;ctrl.viewer.onAfterDraw=(...a)=>{afterDraw?.(...a);updatePore();};
 const use=ctrl.usePoreResult121?.bind(ctrl);if(use)ctrl.usePoreResult121=(...a)=>{const r=use(...a);updatePore();return r};
 ctrl.onDispose(()=>{masks.clear();maskBytes=0});
 ctrl.updateLayers127=()=>{rows();updatePore()};rows();updatePore();
}
