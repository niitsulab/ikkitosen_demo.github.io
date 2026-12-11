// R10 S10-02/03: ONE alignment state for Display, Sequence view and Align residues.
//   s.align            : enabled (apply rotation/translation)           [also mirrored into the legacy #somaAlign checkbox]
//   s.alignUnselected137: also fit Systems whose Sequence row is Select OFF
//   s.align10.refId    : Reference System (null = first System of the cell)
//   s.align10.groups   : {targetSystemId:[{refId,refChain,tgtChain,refRange,tgtRange,pairs:[{ref,mob}]}]}  explicit correspondences
//   s.alignSelections10: selection used ONLY by the Align residues strips (never the Focus selection)
import {normalizeKeys} from '../sequence/selection.js';

const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;};
export const pkey=r=>r.chain+':'+r.auth+(r.ins||r.icode||'');

export function makeAlignSel10(ctrl){
 const s=ctrl.s;s.alignSelections10??={};
 const views=new Set();
 const st={preview:null,anchor:null,suppressClick:false,commits:0,dragging:false,afterDrag:null,
  subscribe(v){views.add(v);return()=>views.delete(v);},
  get(sid){return st.preview?.sid===sid?new Set(st.preview.keys):new Set(s.alignSelections10[sid]||[]);},
  enabled(){return true;},
  _paint(sid,set){for(const v of views){try{v.paint(sid,set)}catch(e){console.error(e)}}},
  setPreview(sid,keys){st.preview={sid,keys:new Set(keys)};st._paint(sid,st.preview.keys);},
  cancelPreview(){const p=st.preview;st.preview=null;if(p)st._paint(p.sid,st.get(p.sid));},
  commit(sid,keys,{final=true}={}){const next=normalizeKeys(keys);if(!final){st.setPreview(sid,next);return;}st.preview=null;s.alignSelections10[sid]=next;st.commits++;st._paint(sid,new Set(next));ctrl.autoAlign10?.(sid);},
  clear(sid){st.commit(sid,[])}};
 return st;
}

/** Protein segments of one System from the stored packet: [{chain,label,res:[{key,auth,ins,name,one}]}] */
export function segmentsOf(ctrl,sid){
 const rt=ctrl.sequenceData?.get(sid)?.meta?.residue_table||[];const out=[];let cur=null;
 for(const r of rt){if(!r.protein)continue;if(!cur||cur.chain!==r.chain){cur={chain:r.chain,res:[]};out.push(cur);}cur.res.push({key:pkey(r),auth:r.auth,ins:r.ins||r.icode||'',name:r.name,one:r.one});}
 const ids=ctrl.segids?.[sid];out.forEach((g,i)=>{g.label=(ids&&ids.length===out.length?ids[i]:'')||('Chain '+g.chain);g.index=i;});return out;
}

export function installAlign10(ctrl){
 const s=ctrl.s,root=ctrl.root;s.align10??={refId:null,groups:{}};
 const A=s.align10;
 ctrl.fitNotes10=ctrl.fitNotes10||{};
 // ---- single state setter ----
 ctrl.setAlign10=async(on,{request=true}={})=>{s.align=!!on;const cb=root.querySelector('#somaAlign');if(cb)cb.checked=!!on;ctrl.paintAlign10?.();if(request)await ctrl.requestFrame();ctrl.changed();};
 ctrl.setAlignUnselected10=async on=>{s.alignUnselected137=!!on;ctrl.paintAlign10?.();if(s.align)await ctrl.requestFrame();ctrl.changed();};
 // legacy checkbox goes through the same setter (readControls would otherwise overwrite)
 const cb=root.querySelector('#somaAlign');if(cb)cb.addEventListener('change',()=>{ctrl.paintAlign10?.();},{signal:ctrl.signal});
 // ---- pairs used by updateFrame ----
 ctrl.alignPairs143=(refId,tgtId)=>{const gs=(A.groups[tgtId]||[]).filter(g=>g.refId===refId);if(!gs.length)return null;return gs.flatMap(g=>g.pairs);};
 ctrl.alignRef10=(frames)=>{const f=frames.find(x=>x.sys.id===A.refId);return f||null;};
 // ---- Sequence view bar ----
 const host=root.querySelector('#somaDetailSequence143')||ctrl.sequenceRegion;
 let bar=root.querySelector('#somaSeqAlign10');
 if(host&&!bar){bar=el('div','soma-seq-align10');bar.id='somaSeqAlign10';
  bar.innerHTML='<b>Scroll</b><button type="button" data-a10="sync"></button>';   /* UI301-07: Align controls live only in the Align residues window */
  const first=host.querySelector('#systemSequences')||host.firstChild;host.insertBefore(bar,first);}
 ctrl.paintAlign10=()=>{
  if(bar){const sy=bar.querySelector('[data-a10=sync]');if(sy){sy.textContent='Sync scroll '+(s.syncScroll10!==false?'ON':'OFF');sy.classList.toggle('active',s.syncScroll10!==false);sy.setAttribute('aria-pressed',String(s.syncScroll10!==false));}}
  ctrl.paintAlignStatus10?.();
 };
 bar?.addEventListener('click',e=>{const b=e.target.closest('[data-a10]');if(!b)return;if(b.dataset.a10==='sync'){s.syncScroll10=s.syncScroll10===false;ctrl.paintAlign10();ctrl.changed();}else if(b.dataset.a10==='on')ctrl.setAlign10(!s.align);else if(b.dataset.a10==='non')ctrl.setAlignUnselected10(!s.alignUnselected137);},{signal:ctrl.signal});
 ctrl.paintAlign10();
 // Sync scroll by RESIDUE POSITION (segment label + topology residue number of the left-most visible cell), never by scroll fraction
 if(host){let busy=false;host.addEventListener('scroll',e=>{const strip=e.target;if(busy||window.__seqRebuild10||s.syncScroll10===false||!strip.classList?.contains('by-chain143'))return;if(strip._set10!==undefined&&Math.abs(strip.scrollLeft-strip._set10)<=1){strip._set10=undefined;return}   /* echo of our own programmatic scroll */const hr=strip.getBoundingClientRect();const cell=[...strip.querySelectorAll('.residue')].find(c=>c.getBoundingClientRect().right>hr.left+1);if(!cell)return;const blk=cell.closest('.segment-block143'),seg=blk?.querySelector('.chain-sep143')?.textContent.split(' ')[0],auth=cell.querySelector('small')?.textContent;const off=cell.getBoundingClientRect().left-hr.left;busy=true;for(const o of host.querySelectorAll('.residue-strip110.by-chain143')){if(o===strip||!o.offsetParent)continue;const tgt=[...o.querySelectorAll('.segment-block143')].filter(b=>b.querySelector('.chain-sep143')?.textContent.split(' ')[0]===seg).flatMap(b=>[...b.querySelectorAll('.residue')]).find(c=>c.querySelector('small')?.textContent===auth);if(tgt){o.scrollLeft+=tgt.getBoundingClientRect().left-o.getBoundingClientRect().left-off;o._set10=o.scrollLeft;}}requestAnimationFrame(()=>{busy=false});},{capture:true,signal:ctrl.signal});}
 return ctrl;
}

/** Align residues panel controls (replaces the single "Fit on selected" bar). */
export function buildAlignPanel10(ctrl,rowsHost,{keyAt}){
 const s=ctrl.s,A=s.align10,sel=ctrl.alignSel10;
 const bar=el('div','soma-align-fit143 soma-align10');
 const opts=()=>ctrl.systems.map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join('');
 bar.innerHTML='<div class="a10row"><label>Reference <select data-k="ref"></select></label><label>Target <select data-k="tgt"></select></label><button type="button" data-k="swap" title="Swap Reference and Target">Swap</button></div>'
 +'<div class="a10row"><label>Ref segment <select data-k="rseg"></select></label><label>from <input data-k="rf" type="number" size="4" style="width:5em"></label><label>to <input data-k="rt" type="number" style="width:5em"></label>'
 +'<label>Target segment <select data-k="tseg"></select></label><label>from <input data-k="tf" type="number" style="width:5em"></label><label>to <input data-k="tt" type="number" style="width:5em"></label><button type="button" data-k="add">Add correspondence</button><button type="button" data-k="addsel" title="Use the residues selected in the strips below (columns aligned by sequence)">Add from strip selection</button></div>'
 +'<div class="a10list" data-k="list"></div><div class="a10row"><button type="button" data-fit-apply>Apply alignment</button><button type="button" data-k="aligntoggle"></button><button type="button" data-fit-reset>Clear alignment</button><small data-fit-note></small></div><div class="a10row"><small data-fit-status></small></div>';
 const q=k=>bar.querySelector('[data-k='+k+']'),note=bar.querySelector('[data-fit-note]');
 const segSel=(selEl,sid,keep)=>{const segs=segmentsOf(ctrl,sid);selEl.innerHTML=segs.map(g=>'<option value="'+g.chain+'">'+g.label+' ('+g.res.length+')</option>').join('');if(keep&&segs.some(g=>g.chain===keep))selEl.value=keep;return segs;};
 const sync=()=>{
  const prevR=q('ref').value||A.refId,prevT=q('tgt').value;q('ref').innerHTML=opts();q('tgt').innerHTML=opts();
  const ids=ctrl.systems.map(x=>x.id);q('ref').value=ids.includes(A.refId)?A.refId:(ids.includes(prevR)?prevR:ids[0]);
  q('tgt').value=ids.includes(prevT)&&prevT!==q('ref').value?prevT:(ids.find(i=>i!==q('ref').value)||ids[0]);
  const rs=segSel(q('rseg'),q('ref').value,q('rseg').value),ts=segSel(q('tseg'),q('tgt').value,q('tseg').value);
  const fill=(segs,c,f,t)=>{const g=segs.find(x=>x.chain===c)||segs[0];if(g&&g.res.length){if(!q(f).value)q(f).value=g.res[0].auth;if(!q(t).value)q(t).value=g.res.at(-1).auth;}};
  fill(rs,q('rseg').value,'rf','rt');fill(ts,q('tseg').value,'tf','tt');list();
 };
 const list=()=>{const tgt=q('tgt').value,gs=(A.groups[tgt]||[]);const L=q('list');L.replaceChildren();
  if(!gs.length){L.append(el('small','','No explicit correspondence for this Target: Apply uses the whole-structure fit (Display > Fit reference range).'));return;}
  gs.forEach((g,i)=>{const r=el('div','a10item');r.append(el('span','',g.refLabel+' '+g.refRange.join('-')+'  <->  '+g.tgtLabel+' '+g.tgtRange.join('-')+'  ('+g.pairs.length+' pairs, '+g.identical+' identical residues)'));const x=el('button','','x');x.type='button';x.title='Remove';x.onclick=()=>{gs.splice(i,1);if(!gs.length)delete A.groups[tgt];list();};r.append(x);L.append(r);});};
 const rangeRes=(sid,chain,a,b)=>{const g=segmentsOf(ctrl,sid).find(x=>x.chain===chain);return g?g.res.filter(r=>r.auth>=a&&r.auth<=b):[];};
 const addPairs=(refId,tgtId,refChain,tgtChain,refRes,tgtRes)=>{
  if(refId===tgtId&&refChain===tgtChain){note.textContent='Reference and Target are the same segment.';return false;}
  if(refRes.length!==tgtRes.length||refRes.length<1){note.textContent='The two ranges must contain the same number of residues (Reference '+refRes.length+', Target '+tgtRes.length+').';return false;}
  const rl=segmentsOf(ctrl,refId).find(x=>x.chain===refChain)?.label,tl=segmentsOf(ctrl,tgtId).find(x=>x.chain===tgtChain)?.label;
  const pairs=refRes.map((r,i)=>({ref:r.key,mob:tgtRes[i].key})),identical=refRes.filter((r,i)=>r.one===tgtRes[i].one).length;
  const gs=A.groups[tgtId]??=[];const dup=new Set(gs.flatMap(g=>g.pairs.map(p=>p.mob)));
  if(pairs.some(p=>dup.has(p.mob))){note.textContent='A Target residue is already used by another correspondence (non-unique mapping rejected).';return false;}
  gs.push({refId,refChain,tgtChain,refLabel:rl,tgtLabel:tl,refRange:[refRes[0].auth,refRes.at(-1).auth],tgtRange:[tgtRes[0].auth,tgtRes.at(-1).auth],pairs,identical});A.refId=refId;return true;};
 q('ref').onchange=q('tgt').onchange=()=>{q('rseg').value='';q('tseg').value='';q('rf').value=q('rt').value=q('tf').value=q('tt').value='';sync();};
 q('rseg').onchange=()=>{q('rf').value=q('rt').value='';sync();};q('tseg').onchange=()=>{q('tf').value=q('tt').value='';sync();};
 q('swap').onclick=()=>{const a=q('ref').value;q('ref').value=q('tgt').value;q('tgt').value=a;A.refId=q('ref').value;const sa=q('rseg').value;q('rseg').value='';q('tseg').value='';q('rf').value=q('rt').value=q('tf').value=q('tt').value='';sync();A.refId=q('ref').value;ctrl.paintAlign10?.();};
 q('add').onclick=()=>{const refId=q('ref').value,tgtId=q('tgt').value;const rr=rangeRes(refId,q('rseg').value,+q('rf').value,+q('rt').value),tr=rangeRes(tgtId,q('tseg').value,+q('tf').value,+q('tt').value);if(addPairs(refId,tgtId,q('rseg').value,q('tseg').value,rr,tr)){note.textContent=rr.length+' pairs added. Press Apply alignment.';list();}};
 q('addsel').onclick=()=>{const refId=q('ref').value,tgtId=q('tgt').value;const cols=ctrl.alignmentMap143?.columns||[];const pr=[];cols.forEach((m,c)=>{const a=m?.[refId],b=m?.[tgtId];const ka=keyAt(refId,c),kb=keyAt(tgtId,c);if(a&&b&&((ka&&sel.get(refId).has(ka))||(kb&&sel.get(tgtId).has(kb))))pr.push([a,b]);});
  if(pr.length<1){note.textContent='Select residues in the Align residues strips first.';return;}
  const mk=m=>({key:m.chain+':'+m.resid+(m.icode||''),chain:m.chain,auth:m.resid,one:'?'});const gs=A.groups[tgtId]??=[];const dup=new Set(gs.flatMap(g=>g.pairs.map(p=>p.mob)));const pairs=pr.map(([a,b])=>({ref:mk(a).key,mob:mk(b).key})).filter(p=>!dup.has(p.mob));
  if(!pairs.length){note.textContent='Those residues are already used.';return;}
  gs.push({refId,refChain:pr[0][0].chain,tgtChain:pr[0][1].chain,refLabel:'strip selection',tgtLabel:'strip selection',refRange:[pr[0][0].resid,pr.at(-1)[0].resid],tgtRange:[pr[0][1].resid,pr.at(-1)[1].resid],pairs,identical:0});A.refId=refId;list();note.textContent=pairs.length+' pairs added from the strip selection.';};
 bar.querySelector('[data-fit-apply]').onclick=async()=>{
  A.refId=q('ref').value;const tgt=q('tgt').value;const gs=A.groups[tgt]||[],n=gs.reduce((z,g)=>z+g.pairs.length,0);
  if(gs.length&&n<3){note.textContent='Only '+n+' correspondence pair(s): at least 3 are needed. Nothing was applied.';return;}
  s.hidden=false;ctrl.lastFit143={};await ctrl.setAlign10(true);
  const f=ctrl.lastFit143||{},t=Object.entries(f).map(([id,v])=>(ctrl.systems.find(x=>x.id===id)?.name||id)+': '+(v.error?'FAILED - '+v.error:v.mode+' fit, '+v.matched+' pairs, RMSD '+v.rmsdBefore.toFixed(2)+' -> '+v.rmsdAfter.toFixed(2)+' A'));
  note.textContent=t.length?t.join(' | '):'Alignment applied (no System needed a transform).';};
 bar.querySelector('[data-fit-reset]').onclick=async()=>{A.groups={};ctrl.lastFit143={};note.textContent='Alignment reset: stored coordinates are shown, correspondences cleared.';list();await ctrl.setAlign10(false);};
 // UI301-05: confirming a residue selection on the Reference and Mobile strips runs the alignment itself.
 const orderOf=sid=>{const m=new Map();segmentsOf(ctrl,sid).forEach(g=>g.res.forEach(r=>m.set(r.key,m.size)));return m;};
 const numOf=k=>+String(k).split(':')[1].replace(/[^0-9-]/g,'');
 let timer=0,seq=0;
 const runAuto=async()=>{
  const my=++seq,refId=q('ref').value||A.refId,tgtId=q('tgt').value;
  if(!refId||!tgtId||refId===tgtId){note.textContent='Choose two different Systems as Reference and Mobile.';return;}
  const ro=orderOf(refId),to=orderOf(tgtId),byOrder=o=>(a,b)=>o.get(a)-o.get(b);
  const rk=[...sel.get(refId)].filter(k=>ro.has(k)).sort(byOrder(ro)),tk=[...sel.get(tgtId)].filter(k=>to.has(k)).sort(byOrder(to));
  if(!rk.length&&!tk.length){note.textContent='Select residues on the Reference strip and on the Mobile strip.';return;}
  const hadPrev=!!(A.groups[tgtId]||[]).length;
  if(rk.length!==tk.length){note.textContent='Reference '+rk.length+' vs Mobile '+tk.length+' residues selected: select the same number on both. '+(hadPrev?'The previous valid alignment is kept.':'No alignment was changed.');return;}
  if(rk.length<3){note.textContent='Only '+rk.length+' pair(s) selected: at least 3 are needed. '+(hadPrev?'The previous valid alignment is kept.':'No alignment was changed.');return;}
  if(new Set(rk).size!==rk.length||new Set(tk).size!==tk.length){note.textContent='Duplicate residues in the selection. The previous alignment is kept.';return;}
  const prevGroups=A.groups[tgtId],prevFit=ctrl.lastFit143,prevRef=A.refId,prevAlign=!!s.align;
  A.groups[tgtId]=[{refId,refChain:'*',tgtChain:'*',refLabel:'strip selection',tgtLabel:'strip selection',refRange:[numOf(rk[0]),numOf(rk.at(-1))],tgtRange:[numOf(tk[0]),numOf(tk.at(-1))],pairs:rk.map((k,i)=>({ref:k,mob:tk[i]})),identical:0,auto:true}];A.refId=refId;
  ctrl.lastFit143={};await ctrl.setAlign10(true);if(my!==seq)return;
  const f=ctrl.lastFit143?.[tgtId];
  if(!f||f.error){
   if(prevGroups)A.groups[tgtId]=prevGroups;else delete A.groups[tgtId];A.refId=prevRef;ctrl.lastFit143=prevFit||{};await ctrl.setAlign10(prevAlign&&hadPrev);
   note.textContent='Alignment could not be updated: '+(f?.error||'no fit result')+'. '+(hadPrev?'The previous valid alignment is kept.':'Nothing was aligned.');
  }else note.textContent='Aligned '+(ctrl.systems.find(x=>x.id===tgtId)?.name||tgtId)+' to '+(ctrl.systems.find(x=>x.id===refId)?.name||refId)+': '+f.matched+' pairs, RMSD '+f.rmsdBefore.toFixed(2)+' -> '+f.rmsdAfter.toFixed(2)+' A.';
  list();ctrl.paintAlignStatus10?.();
 };
 ctrl.autoAlign10=()=>{clearTimeout(timer);timer=setTimeout(()=>runAuto().catch(e=>{note.textContent='Alignment error: '+e.message;}),120);};
 const status=bar.querySelector('[data-fit-status]'),tog=q('aligntoggle');
 ctrl.paintAlignStatus10=()=>{
  tog.textContent='Align '+(s.align?'ON':'OFF');tog.classList.toggle('active',!!s.align);tog.setAttribute('aria-pressed',String(!!s.align));
  const fits=Object.entries(ctrl.lastFit143||{}).filter(([,v])=>v&&!v.error),n=Object.values(A.groups||{}).reduce((z,g)=>z+g.reduce((y,x)=>y+x.pairs.length,0),0);
  status.textContent='Alignment '+(s.align?'ON':'OFF')+(n?' | '+n+' residue pairs':' | no residue correspondence')+(fits.length?' | '+fits.map(([id,v])=>(ctrl.systems.find(x=>x.id===id)?.name||id)+' RMSD '+v.rmsdBefore.toFixed(2)+' -> '+v.rmsdAfter.toFixed(2)+' A ('+v.matched+' atoms)').join('; '):'')+'. Closing this window does not remove the alignment; use Clear alignment.';
 };
 tog.onclick=()=>ctrl.setAlign10(!s.align);
 ctrl.syncAlignPanel10=sync;ctrl.paintAlign10?.();sync();ctrl.paintAlignStatus10();
 return bar;
}
