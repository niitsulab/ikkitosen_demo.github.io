// System colour (3B, design 03 3.6): ONE place that decides which colour a System has in the 3D view, the graph legend and the graph series.
//   Base structure : displayColorMode 'system' -> the System colour; 'solid' / 'group' / 'analysis' as before (colorSpec, moved from features106.js)
//   Added layers   : layers that carry their own explicit colour (lipid, water, user layers) keep it; only layers whose colorMode is 'identity' follow the mode
//   Graph / legend : systemColor() for every System (the value stored with an old result is not used any more)
import {metricColor} from '../geometry.js';
const HEX=/^#[0-9a-f]{6}$/i;
export const toHex=rgb=>'#'+rgb.map(x=>Math.round(Math.max(0,Math.min(1,x))*255).toString(16).padStart(2,'0')).join('');
/** the colour a System has by default = its model-identity colour (the same palette index the 3D view used before), so nothing changes until the user picks one */
export const defaultSystemColor=index=>toHex(metricColor(index,'cluster'));
export function systemColor(ctrl,sys){
  const v=ctrl.s.systemColors?.[sys?.id];
  return HEX.test(v||'')?v.toLowerCase():defaultSystemColor(Math.max(0,ctrl.systems.indexOf(sys)));
}
// --- analysis helpers (moved from features106.js; features106 imports them from here) -----------------------------------------------
export function analysisRows(result,systems=[]){let rows=result?.records;if(!rows&&result?.values)rows=Object.entries(result.values).map(([id,v])=>({id,name:systems.find(s=>s.id===id)?.name||id,...v}));if(!rows&&result?.times_ps&&result?.rmsd)rows=result.times_ps.map((t,i)=>({time:t,time_ps:t,rmsd:result.rmsd[i]}));return (rows||[]).map((r,i)=>({id:r.id||`row-${i}`,name:r.name||`Row ${i+1}`,...(result?.system&&!r.system?{system:result.system}:{}),...r,...(Number.isFinite(r.time_ps)&&!Number.isFinite(r.time)?{time:r.time_ps}:{})}))}
export function numericKeys(rows){return [...new Set(rows.flatMap(r=>Object.keys(r).filter(k=>Number.isFinite(r[k])&&!['frame','resindex'].includes(k)&&!/^system_index(?:_?\d+)?$/i.test(k))))]}
export function resultRange(result,key){const vals=analysisRows(result).map(r=>r[key]).filter(Number.isFinite);return vals.length?[Math.min(...vals),Math.max(...vals)]:[0,1]}
/** colour request of one System for the current display colour mode (all five modes of the old colorSpec, analysis branch included) */
export function colorSpec(ctrl,sys){
  const s=ctrl.s,mode=s.displayColorMode||'identity';
  if(mode==='system') return {color:'solid',solidColor:systemColor(ctrl,sys)};
  if(mode==='solid') return {color:'solid',solidColor:s.displayColor};
  if(mode==='group') return {color:'solid',solidColor:s.groupColors[s.groups[sys.id]??ctrl.systems.indexOf(sys)]||'#5ed6c5'};
  if(mode==='analysis'&&s.analysisColorKey){
    const [aid,key]=s.analysisColorKey.split('|'),result=ctrl.analysisResults?.get(aid),rows=analysisRows(result,ctrl.systems),vals=rows.map(r=>r[key]).filter(Number.isFinite),
      lo=vals.length?Math.min(...vals):0,hi=vals.length?Math.max(...vals):1;
    if(result?.system&&result.system!==sys.id) return {color:'identity'};
    let value=NaN; const own=rows.filter(r=>!r.system||r.system===sys.id);
    if(own.some(r=>Number.isFinite(r.time))) value=own.reduce((a,b)=>Math.abs((a.time??0)-s.time)<Math.abs((b.time??0)-s.time)?a:b)[key];
    else{ const v=own.map(r=>r[key]).filter(Number.isFinite); if(v.length) value=v.reduce((a,b)=>a+b,0)/v.length; }
    return {color:'analysis',value,low:lo,high:hi};
  }
  return {color:'identity'};
}
/** colour of a display layer for the System at `systemIndex`: null = keep the layer as it is.  Called by the worker.build wrapper of display127.js. */
export function layerColor(ctrl,layer,systemIndex){
  if((layer.colorMode||'identity')!=='identity') return null;                       // an explicit layer colour wins (design 3.6 priority rule)
  const sys=ctrl.systems[systemIndex]; if(!sys) return null;
  const spec=colorSpec(ctrl,sys); let hex=null;
  if(spec.color==='solid') hex=spec.solidColor;
  else if(spec.color==='analysis'&&Number.isFinite(spec.value)) hex=toHex(metricColor(spec.value,'gradient',spec.low,spec.high));
  if(!HEX.test(hex||'')) return null;
  (ctrl.renderedColors127??={})[sys.id]=hex.toLowerCase();
  return {colorMode:'solid',color:hex};
}
/** series colours of the graph (id -> hex) and the legend swatches follow the same function */
export function paintSystemColors(ctrl){
  ctrl.analysisPlot?.setSeriesColors(Object.fromEntries(ctrl.systems.map(x=>[x.id,systemColor(ctrl,x)])));
  const host=ctrl.root.querySelector('.soma-system-legend137');
  if(host) [...host.querySelectorAll('.legend-system137 i')].forEach((sw,i)=>{ const sys=ctrl.systems[i]; if(sys) sw.style.background=systemColor(ctrl,sys); });
  for(const card of ctrl.root.querySelectorAll('.system-card')){ const sys=ctrl.systems.find(x=>x.id===card.dataset.id),input=card.querySelector('[data-syscolor]'); if(sys&&input&&document.activeElement!==input) input.value=systemColor(ctrl,sys); }
}
/** colour picker of a System card: the swatch previews while dragging ('input'), the colour is committed on 'change' (one re-render, not one per pixel) */
export function bindSystemColorInput(ctrl,sys,input){
  input.value=systemColor(ctrl,sys);
  input.oninput=null;
  input.onchange=async e=>{
    const v=e.target.value; if(!HEX.test(v||'')) return;
    ctrl.s.systemColors[sys.id]=v.toLowerCase(); ctrl.s.displayColorMode='system';
    const m=ctrl.root.querySelector('#somaColorMode'); if(m) m.value='system';
    paintSystemColors(ctrl);
    try{ await ctrl.requestFrame(); }catch{}
    ctrl.changed();
  };
}
