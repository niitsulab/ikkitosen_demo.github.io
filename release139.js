/* HOTFIX9: synchronized residue coloring for ShowGN MainView.
   - Sequence residues can mirror the exact structure color mode.
   - pLDDT uses AlphaFold threshold colors in both sequence and structure.
   - Optional ensemble RMSF colors are computed from the currently displayed,
     aligned structures and mapped back to each model's residue numbering. */
import {$,api,toast} from './common.js';
import {decode,metricColor} from './geometry.js';

const AF139={veryHigh:'#0053D6',confident:'#65CBF3',low:'#FFDB13',veryLow:'#FF7D45',missing:'#687789'};
const rgbHex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const cssRgb=a=>`rgb(${a.map(x=>Math.round(x)).join(',')})`;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const safe=f=>(...a)=>Promise.resolve().then(()=>f(...a)).catch(e=>{if(e?.name!=='AbortError')toast(e?.message||String(e));});
function textColor(rgb){return (rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)>155?'#102033':'#f7fbff';}
function plddtRGB139(v){if(!Number.isFinite(+v))return rgbHex(AF139.missing);v=+v;if(v>=90)return rgbHex(AF139.veryHigh);if(v>=70)return rgbHex(AF139.confident);if(v>=50)return rgbHex(AF139.low);return rgbHex(AF139.veryLow);}
function rmsfRGB139(v,lo,hi){if(!Number.isFinite(+v))return rgbHex(AF139.missing);let t=clamp((+v-lo)/(hi-lo||1),0,1);return [Math.round(255*(.25+.70*t)),Math.round(255*(.72-.36*t)),Math.round(255*(.87-.53*t))];}
function visibleIds139(ctrl){
 const live=(ctrl.viewer?.models||[]).map(m=>m.meta?.id).filter(id=>id&&ctrl.byId?.get(id)?.atoms>0);if(live.length)return [...new Set(live)].slice(0,24);
 const structural=(ctrl.filtered||[]).filter(r=>r.atoms>0);if(ctrl.s.mode==='gallery'){const start=Math.max(0,+ctrl.s.galleryStart114||0),count=Math.max(1,+ctrl.s.gallerySize114||6);return structural.slice(start,start+count).map(r=>r.id).slice(0,24);}
 let ids=[...ctrl.selected].filter(id=>ctrl.byId?.get(id)?.atoms>0);if(!ids.length&&ctrl.s.focus&&ctrl.byId?.get(ctrl.s.focus)?.atoms>0)ids=[ctrl.s.focus];if(!ids.length)ids=structural.slice(0,12).map(r=>r.id);return ids.slice(0,24);
}
function transform139(xyz,r,t){return [xyz[0]*r[0][0]+xyz[1]*r[1][0]+xyz[2]*r[2][0]+t[0],xyz[0]*r[0][1]+xyz[1]*r[1][1]+xyz[2]*r[2][1]+t[1],xyz[0]*r[0][2]+xyz[1]*r[1][2]+xyz[2]*r[2][2]+t[2]];}
function percentile139(a,p=.95){const v=a.filter(Number.isFinite).sort((x,y)=>x-y);if(!v.length)return 1;const x=(v.length-1)*p,i=Math.floor(x),f=x-i;return v[i]*(1-f)+(v[Math.min(i+1,v.length-1)]||v[i])*f;}

export function enhanceShowGN139(ctrl){
 const root=ctrl.root,s=ctrl.s;root.classList.add('release139');s.residueColorSync139=false;   // UI301-02: toggle removed; a saved ON from an older workspace is ignoredctrl.rmsf139=null;ctrl.rmsf139Promise=null;
 const structurePane=root.querySelector('#displayStructure132')||$('displayPane121');
 const side=$('sidechainToggle126');
 const sync=document.createElement('button');sync.id='residueColorSync139';sync.className='full residue-color-sync139';
 const legend=document.createElement('div');legend.id='residueColorLegend139';legend.className='residue-color-legend139';
 // UI301-02: the 'Sequence <-> structure residue color' toggle and its legend are no longer shown (nodes kept detached so the code below stays valid)

 function patchOptions139(){
  const sel=$('colorBy');if(!sel)return;
  const p=sel.querySelector('option[value="plddt"]');if(p)p.textContent='Residue pLDDT · AlphaFold thresholds';
  let r=sel.querySelector('option[value="rmsf_residue139"]');if(!r){r=document.createElement('option');r.value='rmsf_residue139';r.textContent='Residue RMSF · displayed aligned structures';p?.after(r)||sel.append(r);}
  if(s.color==='rmsf_residue139'||s.color==='plddt'||[...sel.options].some(o=>o.value===s.color))sel.value=s.color;else sel.value='identity';
 }
 const oldVariables=ctrl.variables.bind(ctrl);ctrl.variables=(...a)=>{const out=oldVariables(...a);patchOptions139();return out;};patchOptions139();

 const identity0=ctrl.identityColor133?.bind(ctrl);if(identity0)ctrl.identityColor133=id=>s.color==='rmsf_residue139'?metricColor(Math.max(0,ctrl.rowIndex114?.get(id)??ctrl.rows.findIndex(r=>r.id===id)),'cluster',0,7).map(v=>Math.round(v*255)):identity0(id);

 async function ensureRMSF139(){
  const ids=visibleIds139(ctrl),reference=(s.reference&&ctrl.byId?.get(s.reference)?.atoms>0)?s.reference:ids[0];
  const key=[ids.join(','),reference,s.fit||'all',s.mapping||'sequence'].join('|');if(ctrl.rmsf139?.key===key)return ctrl.rmsf139;if(ctrl.rmsf139Promise?.key===key)return ctrl.rmsf139Promise.promise;
  if(!reference||ids.length<2){ctrl.rmsf139={key,byModel:new Map(),low:0,high:1,values:[],count:ids.length,unavailable:'RMSF needs at least two displayed structures.'};return ctrl.rmsf139;}
  const promise=(async()=>{
   const ref=decode(await ctrl.packet(reference)),nref=ref.meta.residues,sum=new Float64Array(nref*3),sum2=new Float64Array(nref),count=new Uint16Array(nref),mapped=new Map();
   const reply=await api('/api/align',{ids,reference,fit:s.fit||'all',feature:'all',mode:s.mapping||'sequence'},{signal:ctrl.signal});
   for(const fit of reply.results||[]){
    const packet=decode(await ctrl.packet(fit.id)),ca=packet.arrays.ca,r=fit.rotation,t=fit.translation,ri=fit.reference_indices||[],mi=fit.mobile_indices||[],pairs=[];
    for(let k=0;k<Math.min(ri.length,mi.length);k++){
     const rr=+ri[k],mm=+mi[k],off=mm*3,x=[ca[off],ca[off+1],ca[off+2]];if(!x.every(Number.isFinite)||rr<0||rr>=nref)continue;const q=transform139(x,r,t);pairs.push([mm,rr]);count[rr]++;sum[rr*3]+=q[0];sum[rr*3+1]+=q[1];sum[rr*3+2]+=q[2];sum2[rr]+=q[0]*q[0]+q[1]*q[1]+q[2]*q[2];
    }mapped.set(fit.id,{residues:packet.meta.residues,pairs});
   }
   const refVals=new Float32Array(nref);refVals.fill(NaN);const finite=[];for(let i=0;i<nref;i++)if(count[i]>=2){const mx=sum[i*3]/count[i],my=sum[i*3+1]/count[i],mz=sum[i*3+2]/count[i],v=Math.sqrt(Math.max(0,sum2[i]/count[i]-(mx*mx+my*my+mz*mz)));refVals[i]=v;finite.push(v);}
   const high=Math.max(.25,percentile139(finite,.95)),byModel=new Map();for(const [id,m]of mapped){const a=new Float32Array(m.residues);a.fill(NaN);for(const [mi,ri]of m.pairs)a[mi]=refVals[ri];byModel.set(id,a);}const result={key,byModel,low:0,high,values:finite,count:ids.length,reference,excluded:reply.excluded||[]};ctrl.rmsf139=result;return result;
  })();ctrl.rmsf139Promise={key,promise};try{return await promise}finally{if(ctrl.rmsf139Promise?.key===key)ctrl.rmsf139Promise=null;}
 }
 ctrl.ensureRMSF139=ensureRMSF139;

 const build0=ctrl.worker.build.bind(ctrl.worker);ctrl.worker.build=async(buffer,options={},...rest)=>{
  if(options.color==='rmsf_residue139'){const p=decode(buffer),rm=ctrl.rmsf139,vals=rm?.byModel?.get(p.meta.id);options={...options,residueMetric139:vals||null,low:rm?.low??0,high:rm?.high??1};}
  return build0(buffer,options,...rest);
 };

 function rowFor139(id){return ctrl.sequenceRowMap113?.get(id)||ctrl.sequenceResult?.rows?.find(r=>r.id===id)||null;}
 function cellRGB139(id,row,j){
  if(!s.residueColorSync139)return null;
  if(s.color==='plddt')return plddtRGB139(row?.res_plddt?.[j]);
  if(s.color==='rmsf_residue139'){const idx=row?.residue_indices?.[j],v=Number.isInteger(idx)?ctrl.rmsf139?.byModel?.get(id)?.[idx]:NaN;return rmsfRGB139(v,ctrl.rmsf139?.low??0,ctrl.rmsf139?.high??1);}
  const rgb=ctrl.identityColor133?.(id);return Array.isArray(rgb)?rgb:null;
 }
 function paintLegend139(){
  sync.classList.toggle('active',!!s.residueColorSync139);sync.setAttribute('aria-pressed',String(!!s.residueColorSync139));sync.textContent='Sequence ↔ structure residue color  '+(s.residueColorSync139?'ON':'OFF');
  if(!s.residueColorSync139){legend.innerHTML='<small>OFF: sequence residue cells keep their normal display colors.</small>';return;}
  if(s.color==='plddt')legend.innerHTML=`<div class="residue-legend-title139">pLDDT threshold</div><div class="residue-thresholds139"><span><i style="background:${AF139.veryHigh}"></i>Very high ≥90</span><span><i style="background:${AF139.confident}"></i>Confident 70–90</span><span><i style="background:${AF139.low}"></i>Low 50–70</span><span><i style="background:${AF139.veryLow}"></i>Very low &lt;50</span></div>`;
  else if(s.color==='rmsf_residue139'){const r=ctrl.rmsf139;if(r?.unavailable)legend.innerHTML=`<small>${r.unavailable}</small>`;else legend.innerHTML=`<div class="residue-legend-title139">Ensemble RMSF · displayed aligned structures</div><div class="rmsf-bar139"></div><div class="rmsf-ticks139"><span>0 Å</span><span>${(r?.high??1).toFixed(2)} Å (95th percentile)</span></div>`;}
  else legend.innerHTML='<small>Sequence residues use the same model color as the corresponding 3D structure.</small>';
 }
 async function paintSequences139(){
  if(ctrl.closed)return;const data=ctrl.sequenceResult||null,rows=new Map((data?.rows||[]).map(r=>[r.id,r]));
  for(const line of root.querySelectorAll('#sequenceRows121 .sequence-id-row121')){
   const id=line.dataset.modelId;if(!id||id==='consensus126')continue;const row=rows.get(id)||rowFor139(id),cells=line.querySelectorAll('[data-ribbon-col126]');for(const b of cells){const j=+b.dataset.ribbonCol126,rgb=cellRGB139(id,row,j);if(rgb){b.style.backgroundColor=cssRgb(rgb);b.style.color=textColor(rgb);b.classList.add('residue-color-synced139');const metric=s.color==='plddt'?`pLDDT ${Number(row?.res_plddt?.[j]).toFixed(1)}`:s.color==='rmsf_residue139'?`RMSF ${(Number.isInteger(row?.residue_indices?.[j])?ctrl.rmsf139?.byModel?.get(id)?.[row.residue_indices[j]]:NaN)?.toFixed?.(2)??'N/A'} Å`:'';if(metric)b.title=`${row?.name||id} / aligned position ${j+1} / ${metric}`;}else{b.style.removeProperty('background-color');b.style.removeProperty('color');b.classList.remove('residue-color-synced139');}}
  }
  // Legacy focused strip is normally hidden in 1.0.38 but remains supported.
  const id=s.focus;if(id&&root.querySelector('#sequence')?.children.length){try{const d=await ctrl.detail(id),protein=d.residue_table.map((r,i)=>[r,i]).filter(([r])=>r.protein);for(const [k,b]of [...root.querySelector('#sequence').children].entries()){const [r,i]=protein[k]||[],row={res_plddt:[d.res_plddt?.[i]],residue_indices:[i]},rgb=cellRGB139(id,row,0);if(rgb){b.style.backgroundColor=cssRgb(rgb);b.style.color=textColor(rgb);}else{b.style.removeProperty('background-color');b.style.removeProperty('color');}}}catch{}
  }
  paintLegend139();
 }
 ctrl.paintResidueColorSync139=paintSequences139;

 const ribbons0=ctrl.renderRibbons126?.bind(ctrl);if(ribbons0)ctrl.renderRibbons126=async(...a)=>{const out=await ribbons0(...a);await paintSequences139();return out;};
 const sequence0=ctrl.sequence.bind(ctrl);ctrl.sequence=async(...a)=>{const out=await sequence0(...a);await paintSequences139();return out;};
 const rebuild0=ctrl.rebuild.bind(ctrl);ctrl.rebuild=async(...a)=>{if(s.color==='rmsf_residue139')await ensureRMSF139();const out=await rebuild0(...a);await paintSequences139();return out;};

 sync.onclick=safe(async()=>{s.residueColorSync139=!s.residueColorSync139;if(s.residueColorSync139&&s.color==='rmsf_residue139')await ensureRMSF139();paintLegend139();await paintSequences139();ctrl.changed();});
 $('colorBy')?.addEventListener('change',safe(async()=>{patchOptions139();if($('colorBy').value==='rmsf_residue139')await ensureRMSF139();await paintSequences139();paintLegend139();}),{signal:ctrl.signal});
 paintLegend139();
}
