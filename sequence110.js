import {paintCell,AA_PAGE} from './core/contrast.js';
import {esc} from './common.js';
import {residueKey,bindPointerSelect,normalizeKey} from './sequence/selection.js';
export {residueKey};
export const heatModes={
 rank:{name:'Amino-acid frequency rank',min:1,max:20,unit:'rank',note:'1 = most frequent. All 20 canonical types are ranked; equal counts break alphabetically.'},
 probability:{name:'Amino-acid occurrence',min:0,max:100,unit:'%',note:'Count at this reference position / analysis scope. Gaps remain in the denominator.'},
 conservation:{name:'Consensus frequency',min:0,max:100,unit:'%'},
 entropy:{name:'Conservation',min:0,max:1,unit:'',note:'1 - Shannon entropy / log2(20).'},
 hydropathy:{name:'Mean hydropathy',min:-4.5,max:4.5,unit:'KD'},
 charge:{name:'Mean charge proxy',min:-1,max:1,unit:'',note:'D/E = -1, K/R = +1; other residues = 0, not a titration model.'},
 tm:{name:'Alpha-helical TM propensity',min:0,max:100,unit:'score',note:'Local hand-parameterised HMM. 0-100 propensity, NOT trained TMHMM and NOT calibrated membrane probability.'},
 plddt:{name:'Residue pLDDT',min:0,max:100,unit:'',note:'AF confidence when available. FASTA-only or non-AF structures are gray.'},
 consensus_diff:{name:'Consensus Diff',min:0,max:1,unit:'diff',note:'0 = same as Consensus; 1 = different at this aligned position.'},
 ref_diff:{name:'Ref Diff',min:0,max:1,unit:'diff',note:'0 = same as Ref; 1 = different. Gray when no Ref residue is mapped.'}
};
const KD=Object.fromEntries([...'ACDEFGHIKLMNPQRSTVWY'].map((a,i)=>[a,[1.8,2.5,-3.5,-3.5,2.8,-.4,-3.2,4.5,-3.9,3.8,1.9,-3.5,-1.6,-3.5,-4.5,-.8,-.7,4.2,-.9,-1.3][i]]));
const stops=['#482878','#365e9d','#2582a8','#1aa19a','#49bb72','#93ce45','#d7d84d','#f3b843','#e87c36','#c74242'];
const diverging=['#245da4','#5a9dcc','#b6d9df','#eef1dc','#eac27c','#d37b46','#a93f4a'];
const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
export function heatColor(t,divergingMode=false){t=Math.max(0,Math.min(1,t));const p=divergingMode?diverging:stops,x=t*(p.length-1),i=Math.min(p.length-2,Math.floor(x)),u=x-i,a=hex(p[i]),b=hex(p[i+1]);return a.map((n,j)=>Math.round(n*(1-u)+b[j]*u));}
export function heatValue(data,row,j,mode){const f=data.frequencies[j]||{},a=row.sequence[j];if(a==='-'||!a)return null;const n=data.analysis_count||data.rows.length||1,c=f.counts||{};
 if(mode==='consensus_diff'){const b=data.consensus_sequence?.[j];return b&&b!=='-'?(a===b?0:1):null;}if(mode==='ref_diff'){const ref=(data.pinned_rows||[]).find(r=>r.kind==='reference'),b=ref?.sequence?.[j];return b&&b!=='-'?(a===b?0:1):null;}
 if(mode==='rank')return f.ranks?.[a]??null;if(mode==='probability')return 100*(c[a]||0)/n;if(mode==='conservation')return 100*(f.conservation||0);if(mode==='entropy')return 1-(f.entropy||0)/Math.log2(20);if(mode==='tm')return row.tm_score?.[j]??null;if(mode==='plddt')return row.res_plddt?.[j]??null;
 const sum=Object.entries(c).reduce((s,[aa,k])=>s+k*(mode==='hydropathy'?(KD[aa]||0):'KR'.includes(aa)?1:'DE'.includes(aa)?-1:0),0),den=Object.entries(c).filter(([aa])=>aa in KD).reduce((s,[_,k])=>s+k,0);return den?sum/den:null;}
export function makeHeatLegend(mode){const s=heatModes[mode]||heatModes.rank;const div=document.createElement('div');div.className='heat-legend110';if(['consensus_diff','ref_diff'].includes(mode)){div.innerHTML=`<div><b>${esc(s.name)}</b></div><div class="heat-bar110" style="background:linear-gradient(90deg,rgb(43,122,143) 0 49%,rgb(218,91,112) 51% 100%)"></div><div class="heat-ticks110"><span>Same</span><span></span><span>Different</span></div><small>${esc(s.note||'')} Gray = gap / unavailable.</small>`;return div;}const reverse=mode==='rank';const cols=Array.from({length:20},(_,i)=>`rgb(${heatColor(reverse?1-i/19:i/19,['charge','hydropathy'].includes(mode)).join(',')})`);div.innerHTML=`<div><b>${esc(s.name)}</b> <span>${esc(s.unit)}</span></div><div class="heat-bar110" style="background:linear-gradient(90deg,${cols.join(',')})"></div><div class="heat-ticks110"><span>${s.min}</span><span>${((s.min+s.max)/2).toFixed(mode==='rank'?1:0)}</span><span>${s.max}</span></div><small>${esc(s.note||'')} Gray = gap / unavailable.</small>`;return div;}
function aaCharge(a){return 'KR'.includes(a)?1:'DE'.includes(a)?-1:0}
function consensusAA(data,j){const f=data.frequencies?.[j];if(!f)return '-';return Object.keys(f.ranks||{}).find(a=>f.ranks[a]===1&&(f.counts?.[a]||0)>0)||'-'}
export function sequenceSortValue(data,row,j,variable='probability',heatMode='rank'){
 const mode=variable==='same'?heatMode:variable,a=row.sequence?.[j]||'-',f=data.frequencies?.[j]||{},n=data.analysis_count||data.rows?.length||1;
 if(mode==='aa')return a;
 if(a==='-'||!a)return null;
 if(mode==='rank')return f.ranks?.[a]??null;
 if(mode==='probability')return 100*(f.counts?.[a]||0)/n;
 if(mode==='consensus')return a===consensusAA(data,j)?1:0;
 if(mode==='consensus_diff'){const b=data.consensus_sequence?.[j];return b&&b!=='-'?(a===b?0:1):null;}
 if(mode==='ref_diff'){const ref=(data.pinned_rows||[]).find(r=>r.kind==='reference'),b=ref?.sequence?.[j];return b&&b!=='-'?(a===b?0:1):null;}
 if(mode==='hydropathy')return KD[a]??null;
 if(mode==='charge')return aaCharge(a);
 if(mode==='tm')return row.tm_score?.[j]??null;
 if(mode==='plddt')return row.res_plddt?.[j]??null;
 if(mode==='conservation')return f.conservation??null;
 if(mode==='entropy')return 1-(f.entropy||0)/Math.log2(20);
 return null;
}
export function orderSequenceRows(data,selectedIds=new Set(),sort={}){
 const selected=selectedIds instanceof Set?selectedIds:new Set(selectedIds||[]),active=selected.size>0,j=Number.isInteger(sort.position)?sort.position:null,variable=sort.variable||'probability',reverse=sort.direction==='reverse';
 const rows=(data.rows||[]).map((row,index)=>({row,index}));
 const cmpValue=(a,b)=>{
  if(j===null)return a.row.name.localeCompare(b.row.name)||a.index-b.index;
  const va=sequenceSortValue(data,a.row,j,variable,sort.heatMode||'rank'),vb=sequenceSortValue(data,b.row,j,variable,sort.heatMode||'rank');
  if(va==null&&vb!=null)return 1;if(vb==null&&va!=null)return -1;
  let c=0;if(typeof va==='string'||typeof vb==='string')c=String(va??'').localeCompare(String(vb??''));else if(Number.isFinite(va)&&Number.isFinite(vb)){const rankMode=variable==='rank'||(variable==='same'&&sort.heatMode==='rank');c=rankMode?(va-vb):(vb-va)}
  if(reverse)c=-c;return c||a.row.name.localeCompare(b.row.name)||a.index-b.index;
 };
 rows.sort((a,b)=>{if(active){const sa=selected.has(a.row.id),sb=selected.has(b.row.id);if(sa!==sb)return sa?-1:1}return cmpValue(a,b)});
 return rows.map(x=>x.row);
}

// E4: this builds the DOM and paints; ALL pointer / click / Esc handling is bindPointerSelect (sequence/selection.js).
// With {sid,selection} the strip is a view of the SelectionController; without, getKeys/onChange(keys,final) are used (Align fit residues, consensus strip).
const SCROLL10=window.__SCROLL10=new Map();   // R10: horizontal position per System survives every rebuild of its strip
export function installStrip(host,residues,getKeys,onChange,{align=false,signal,sid,selection}={}){
 host._stripAbort?.abort();const parentSignal=signal;host._stripAbort=new AbortController();parentSignal?.addEventListener('abort',()=>host._stripAbort?.abort(),{once:true});signal=host._stripAbort.signal;
 const skey=sid||host.closest('[data-system-id137],[data-system-id]')?.dataset.systemId137||host.id||'strip';const keepScroll=host.scrollLeft||SCROLL10.get(skey)||0;host.addEventListener('scroll',()=>{if(!window.__seqRebuild10)SCROLL10.set(skey,host.scrollLeft)},{signal:host._stripAbort.signal,passive:true});host.replaceChildren();host.classList.add('residue-strip110');window.__seqRebuild10=(window.__seqRebuild10|0)+1;{let tries=0;const put=()=>{host.scrollLeft=keepScroll;if(keepScroll&&Math.abs(host.scrollLeft-keepScroll)>1&&++tries<30)requestAnimationFrame(put);else requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__seqRebuild10=Math.max(0,(window.__seqRebuild10|0)-1)}))};requestAnimationFrame(put)}   // R10: a rebuild must not jump the track back to 0
 host.style.touchAction='pan-x';
 const rs=residues.filter(r=>r.protein!==false),keys=rs.map(residueKey),multiChain=new Set(rs.map(r=>r.chain)).size>1&&!align&&rs.length>0,chainNo=new Map();if(multiChain)host.classList.add('by-chain143');
 let blk=null,cells=null;const segKeys=new Map();
 const buttons=rs.map((r,i)=>{if(multiChain&&(i===0||r.chain!==rs[i-1].chain)){const n=chainNo.size;chainNo.set(r.chain,n);blk=document.createElement('div');blk.className='segment-block143';blk.dataset.chain=r.chain;const seg=window.SEGLABEL?.(host,r.chain,n);const hd=document.createElement('button');hd.type='button';hd.className='chain-sep143';hd.dataset.segmentHeader='1';hd.tabIndex=-1;hd.textContent=seg||('Chain '+r.chain);hd.title='Select all residues of '+(seg||('chain '+r.chain));cells=document.createElement('div');cells.className='seg-cells143';blk.append(hd,cells);host.append(blk);segKeys.set(hd,[]);blk._hd=hd;}
  const b=document.createElement('button');b.type='button';b.className='residue';b.dataset.stripIndex=i;b.dataset.key=keys[i];b.dataset.chain=r.chain;b.tabIndex=i===0?0:-1;const sg=multiChain?(window.SEGLABEL?.(host,r.chain,chainNo.get(r.chain))||''):'';b.title=`${sg?'Segment '+sg+' / ':''}Chain ${r.chain} / ${keys[i]} ${r.name||r.one} / topology residue ${r.auth}${r.icode?' (ins '+r.icode+')':''} / position ${i+1}${r.ss&&r.ss!=='?'?' / '+r.ss+' (geometry)':''}`;b.innerHTML=`<small>${r.auth}</small><b>${esc(r.one)}</b>`;(multiChain?cells:host).append(b);if(multiChain)segKeys.get(blk._hd).push(keys[i]);return b});
 if(multiChain)host.addEventListener('click',e=>{const hd=e.target.closest?.('[data-segment-header]');if(!hd||!host.contains(hd))return;const ks=segKeys.get(hd)||[];const cur=new Set(selection?selection.get(sid):(getKeys()||[])),all=ks.length>0&&ks.every(k=>cur.has(k));if(all)ks.forEach(k=>cur.delete(k));else ks.forEach(k=>cur.add(k));/* UI301-08 */if(selection){if(selection.enabled(sid))selection.commit(sid,[...cur],{source:'segment'});}else onChange([...cur],true);paint();},{signal});
 const paintSet=set=>{buttons.forEach((b,i)=>{const on=set.has(keys[i]);b.classList.toggle('selected',on);b.classList.toggle('sequence-unselected143',!!set.size&&!on);b.setAttribute('aria-pressed',on);});};
 const paint=()=>paintSet(new Set(selection?selection.get(sid):(getKeys()||[])));paint();
 if(selection){const off=selection.subscribe({paint:(s,set)=>{if(s===sid&&host.isConnected)paintSet(set)}});signal.addEventListener('abort',off,{once:true});}
 const cellAt=el=>{const b=el?.closest?.('[data-strip-index]');return b&&host.contains(b)?{index:+b.dataset.stripIndex,key:b.dataset.key}:null;};
 const range=(a,b)=>{const o=[];for(let j=Math.min(a.index,b.index);j<=Math.max(a.index,b.index);j++)o.push(keys[j]);return o;};
 bindPointerSelect(host,{sid,cellAt,range,selection,get:()=>getKeys()||[],onPreview:(k)=>paintSet(new Set(k)),onCommit:k=>{onChange(k,true);paint();},signal});
 host.addEventListener('keydown',e=>{ // roving tabindex: arrows / Home / End move focus, Shift+arrow extends, Ctrl/Cmd+A selects all (design 7.3)
  const b=e.target.closest?.('[data-strip-index]');if(!b)return;const i=+b.dataset.stripIndex;let j=null;
  if(e.key==='ArrowRight')j=Math.min(buttons.length-1,i+1);else if(e.key==='ArrowLeft')j=Math.max(0,i-1);else if(e.key==='Home')j=0;else if(e.key==='End')j=buttons.length-1;
  if(j!==null){e.preventDefault();buttons.forEach((x,n)=>x.tabIndex=n===j?0:-1);buttons[j].focus();if(e.shiftKey&&selection&&selection.enabled(sid)){const s=selection.get(sid);for(let n=Math.min(i,j);n<=Math.max(i,j);n++)s.add(keys[n]);selection.commit(sid,[...s],{source:'key'});}return;}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();if(selection){if(selection.enabled(sid))selection.commit(sid,keys,{source:'key'});}else onChange([...keys],true);paint();}
 },{signal});
 return {paint};
}

export class SequenceGrid110{
 constructor(host,{onModel,onResidues,selection,getSelected,getModelSelection,onSortPosition,signal}){this.host=host;this.onModel=onModel;this.onResidues=onResidues;this.getSelected=getSelected;this.modelSelectionAware=!!getModelSelection;this.getModelSelection=getModelSelection||(()=>new Set());this.onSortPosition=onSortPosition;this.signal=signal;this.data=null;this.mode='rank';this.scale=24;this.sort={position:null,variable:'probability',direction:'preferred',heatMode:'rank'};host.classList.add('sequence-v110');this.frame=document.createElement('div');this.frame.className='sequence-matrix110';this.spacer=document.createElement('div');this.layer=document.createElement('div');this.layer.className='matrix-layer110';this.frame.append(this.spacer,this.layer);host.append(this.frame);this.frame.addEventListener('scroll',()=>this.draw(),{passive:true,signal});
 // E4: pointer handling is the shared bindPointerSelect; a cell carries its System id, keys are normalised (server rows use the raw chain, '' for a blank chain)
 const rowOf=id=>this.data?.rows.find(r=>r.id===id),keyOf=(row,j)=>row?.residue_keys?.[j]?normalizeKey(row.residue_keys[j]):null;
 this.selection=selection;bindPointerSelect(this.frame,{selection,signal,
  cellAt:el=>{const c=el?.closest?.('[data-col110]');if(!c)return null;const row=rowOf(c.dataset.row110),j=+c.dataset.col110,key=keyOf(row,j);return key?{sid:row.id,row:row.id,index:j,key}:null;},
  range:(a,b)=>{const row=rowOf(a.sid),o=[];for(let k=Math.min(a.index,b.index);k<=Math.max(a.index,b.index);k++){const key=keyOf(row,k);if(key)o.push(key)}return o;}});
 this.observer=new ResizeObserver(()=>this.draw());this.observer.observe(this.frame);signal?.addEventListener('abort',()=>this.observer.disconnect(),{once:true});}
 set(data,mode='rank',scale=24,sort=null){this.data=data;this.mode=mode;this.scale=scale;if(sort)this.sort={...this.sort,...sort,heatMode:mode};else this.sort.heatMode=mode;this.spacer.style.width=(220+data.columns.length*scale)+'px';this.spacer.style.height=((data.rows.length+1)*40)+'px';this.draw()}
 setSort(sort){this.sort={...this.sort,...sort,heatMode:this.mode};this.draw()}
 draw(){const d=this.data;if(!d)return;const frame=this.frame,s=this.scale,width=220+d.columns.length*s,selected=new Set(this.getModelSelection?.()||[]),ordered=orderSequenceRows(d,selected,{...this.sort,heatMode:this.mode}),first=Math.max(0,Math.floor(frame.scrollTop/40)-1),last=Math.min(ordered.length,first+Math.ceil(frame.clientHeight/40)+3),left=Math.max(0,Math.floor((frame.scrollLeft-220)/s)-2),right=Math.min(d.columns.length,left+Math.ceil(frame.clientWidth/s)+12);this.layer.replaceChildren();
 const h=document.createElement('div');h.className='matrix-row110 matrix-header110';h.style.cssText=`top:${frame.scrollTop}px;width:${width}px`;const name=document.createElement('div');name.className='matrix-name110';name.style.left=frame.scrollLeft+'px';name.textContent='ReferencePos  /  α Helix  β Sheet';h.append(name);
 for(let j=left;j<right;j++){const r=d.columns[j],b=document.createElement('button');b.type='button';b.className='matrix-cell110 ref-pos110 ss-'+(r.ss||'C')+(this.sort.position===j?' sort-active110':'');b.style.cssText=`left:${220+j*s}px;width:${s}px`;b.innerHTML=`<small>${r.ss==='H'?'α':r.ss==='E'?'β':''}</small>${r.auth}${this.sort.position===j?'<i>↕</i>':''}`;b.title=`${residueKey(r)} / ${r.ss==='H'?'Helix':r.ss==='E'?'Beta sheet':r.ss==='?'?'No structure':'Coil'} (geometry, not DSSP)\nClick to sort rows by this position.`;b.onclick=()=>{this.sort.position=j;this.onSortPosition?.(j,r);this.draw()};h.append(b)}this.layer.append(h);
 const spec=heatModes[this.mode]||heatModes.rank,hasModelSelection=selected.size>0;
 for(let i=first;i<last;i++){const row=ordered[i],modelSelected=selected.has(row.id),el=document.createElement('div');el.className='matrix-row110'+(modelSelected?' model-selected110':'')+(hasModelSelection&&!modelSelected?' model-muted110':'');el.style.cssText=`top:${(i+1)*40}px;width:${width}px`;const n=document.createElement('div');n.className='matrix-name110'+(modelSelected?' selected':'');n.style.left=frame.scrollLeft+'px';const chk=document.createElement('input');chk.type='checkbox';chk.checked=this.modelSelectionAware?modelSelected:true;chk.title=this.modelSelectionAware?(modelSelected?'Remove from selected structures':'Select this sequence / structure'):'Remove this sequence from the view';chk.onchange=()=>this.onModel(row.id,this.modelSelectionAware?'toggle':false);const title=document.createElement('button');title.textContent=row.name;title.title=row.name+(row.has_structure===false?' (FASTA / no structure)':'');title.onclick=()=>this.onModel(row.id,this.modelSelectionAware?'focus':true);n.append(chk,title);el.append(n);const picked=new Set(this.getSelected(row.id)||[]);
 for(let j=left;j<right;j++){const a=row.sequence[j]||'-',value=heatValue(d,row,j,this.mode),cell=document.createElement('button');cell.className='matrix-cell110';cell.dataset.row110=row.id;cell.dataset.col110=j;cell.textContent=a;cell.style.cssText=`left:${220+j*s}px;width:${s}px`;const valid=Number.isFinite(value);let t=valid?(value-spec.min)/(spec.max-spec.min):0;if(this.mode==='rank')t=1-t;const rgb=valid?heatColor(t,['charge','hydropathy'].includes(this.mode)):[66,74,87];const sel=picked.has(normalizeKey(row.residue_keys[j])),pc=paintCell(rgb,{page:document.body?.dataset.theme==='light'?AA_PAGE.light:AA_PAGE.dark,alpha:picked.size&&!sel?.2:1,prefer:[[17,33,51],[243,247,252]]});cell.style.backgroundColor=`rgb(${pc.fill.join(',')})`;cell.style.color=pc.text;cell.style.opacity='1';cell.classList.toggle('picked',sel);cell.title=`${row.name}\n${residueKey(d.columns[j])}  ${a}\n${spec.name}: ${valid?value.toFixed(2):'N/A'} ${spec.unit}\n${JSON.stringify(d.frequencies[j]?.counts||{})}`;el.append(cell)}this.layer.append(el)}
 }
 dispose(){this.observer.disconnect();this.host.replaceChildren()}
}
