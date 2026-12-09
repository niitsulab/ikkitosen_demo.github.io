// R10 S10-04/05: Center is computed in the browser from the stored packet coordinates (geometric centre; NOT centre of mass).
// The stored coordinates are never modified: only the display origin passed to the mesh builder changes.
import {segmentsOf} from './align10.js';

const unavailable=(feature,reason)=>{try{window.DEMO_R5?.unavailable?.(feature,reason)}catch(e){console.warn(e)}};
export const CENTER_MODES={box:'Simulation box center',protein:'Protein assembly center',segment:'Selected segment center',residues:'Selected residues center (Sequence view)',visible:'Visible geometry center',selection:'Selected atoms (geometric center)'};

/** Atom-index predicate for a small VMD subset. Throws Error('unsupported: ...') for anything else. */
export function parseSelection(text,packet,ctrl,sid){
 const m=packet.meta,A=packet.arrays,N=m.atoms,rt=m.residue_table,names=m.atom_names;
 const tok=String(text||'').trim().split(/\s+/).filter(Boolean);if(!tok.length)throw Error('empty selection');
 let p=0;const lower=t=>t.toLowerCase();
 const segs=segmentsOf(ctrl,sid);const chainOfLabel=l=>segs.find(g=>g.label.split(' ')[0].toLowerCase()===l.toLowerCase())?.chain;
 const kw=new Set(['and','or','not','protein','all','name','resname','resid','chain','segid','lipid','backbone','to']);
 const vals=()=>{const o=[];while(p<tok.length&&!['and','or'].includes(lower(tok[p])))o.push(tok[p++]);if(!o.length)throw Error('unsupported: missing value');return o;};
 const atomsWhere=f=>{const out=new Uint8Array(N);for(let i=0;i<N;i++)out[i]=f(i,rt[A.atom_res[i]],names[A.atom_name[i]])?1:0;return out;};
 const and=(a,b)=>a.map((x,i)=>x&b[i]),or=(a,b)=>a.map((x,i)=>x|b[i]),not=a=>a.map(x=>x?0:1);
 const BB=new Set(['N','CA','C','O']);
 const term=()=>{const t=lower(tok[p++]||'');
  if(t==='not')return not(term());
  if(t==='all')return atomsWhere(()=>true);
  if(t==='protein')return atomsWhere((i,r)=>!!r?.protein);
  if(t==='lipid')return atomsWhere((i,r)=>!r?.protein);
  if(t==='backbone')return atomsWhere((i,r,n)=>!!r?.protein&&BB.has(n));
  if(t==='name'){const v=new Set(vals().map(x=>x.toUpperCase()));return atomsWhere((i,r,n)=>v.has(String(n).toUpperCase()));}
  if(t==='resname'){const v=new Set(vals().map(x=>x.toUpperCase()));return atomsWhere((i,r)=>v.has(String(r?.name).toUpperCase()));}
  if(t==='chain'){const v=new Set(vals());return atomsWhere((i,r)=>v.has(r?.chain));}
  if(t==='segid'){const v=vals().map(chainOfLabel);if(v.some(x=>x==null))throw Error('unsupported: unknown segid (available: '+segs.map(g=>g.label.split(' ')[0]).join(', ')+')');const vs=new Set(v);return atomsWhere((i,r)=>vs.has(r?.chain));}
  if(t==='resid'){const v=vals(),ranges=[];for(let k=0;k<v.length;k++){const a=+v[k];if(!Number.isFinite(a))throw Error('unsupported: resid '+v[k]);if(lower(v[k+1]||'')==='to'){const b=+v[k+2];if(!Number.isFinite(b))throw Error('unsupported: resid range');ranges.push([a,b]);k+=2;}else ranges.push([a,a]);}return atomsWhere((i,r)=>r&&ranges.some(([a,b])=>r.auth>=a&&r.auth<=b));}
  throw Error('unsupported: "'+(tok[p-1]||'')+'"');};
 const conj=()=>{let a=term();while(p<tok.length&&lower(tok[p])==='and'){p++;a=and(a,term());}return a;};
 let a=conj();while(p<tok.length){if(lower(tok[p])!=='or')throw Error('unsupported: "'+tok[p]+'"');p++;a=or(a,conj());}return a;
}

export function installCenter10(ctrl){
 const s=ctrl.s,root=ctrl.root;ctrl.centerInfo10=ctrl.centerInfo10||{};
 s.centerMode=s.centerMode in CENTER_MODES?s.centerMode:'box';s.centerSegment10??='';
 const sel=root.querySelector('#centerMode110'),txt=root.querySelector('#centerSelection110'),pbc=root.querySelector('#pbcMode110'),btn=root.querySelector('#applyImaging110');
 if(!sel||!btn)return;
 const imaging=sel.closest('.imaging-options110'),boxHost=root.querySelector('.box126');if(imaging&&boxHost&&!imaging.dataset.moved10){boxHost.after(imaging);imaging.dataset.moved10='1';imaging.classList.add('center10-main');}   // R10: Center must not hide inside the collapsed Advanced block
 sel.innerHTML=Object.entries(CENTER_MODES).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');sel.value=s.centerMode;
 let segSel=root.querySelector('#centerSegment10');if(!segSel){segSel=document.createElement('select');segSel.id='centerSegment10';segSel.className='full';segSel.setAttribute('aria-label','Segment for Center');sel.after(segSel);}
 const note=document.createElement('small');note.id='centerInfo10';note.className='muted';btn.after(note);
 const fillSegs=()=>{const sid=ctrl.s.focus||ctrl.systems[0]?.id,segs=sid?segmentsOf(ctrl,sid):[];const keep=s.centerSegment10;segSel.innerHTML=segs.map(g=>'<option value="'+g.label.split(' ')[0]+'">'+g.label+'</option>').join('');if(segs.some(g=>g.label.split(' ')[0]===keep))segSel.value=keep;else{segSel.value=segs[0]?.label.split(' ')[0]||'';}};
 const showFields=()=>{segSel.hidden=sel.value!=='segment';txt.hidden=sel.value!=='selection';};
 fillSegs();showFields();ctrl.fillCenterSegments10=fillSegs;
 const keyset=sid=>new Set(s.residueSelections?.[sid]||[]);
 const resKey=r=>r.chain+':'+r.auth+(r.ins||'');
 /** returns {center,atoms,residues}|null (null = use the packet display_center) */
 ctrl.computeCenter10=(packet,sys,mode=s.centerMode,opts={})=>{
  const m=packet.meta,A=packet.arrays,N=m.atoms,rt=m.residue_table;
  if(mode==='box'){const b=m.box;return b?{center:[b[0]/2,b[1]/2,b[2]/2],atoms:N,residues:rt.length,note:'box'}:null;}
  let pick;
  if(mode==='protein')pick=i=>!!rt[A.atom_res[i]]?.protein;
  else if(mode==='visible')pick=()=>true;
  else if(mode==='segment'){const g=segmentsOf(ctrl,sys.id).find(x=>x.label.split(' ')[0]===(opts.segment??s.centerSegment10));if(!g)throw Error('empty: no such segment in '+sys.name);pick=i=>rt[A.atom_res[i]]?.chain===g.chain&&!!rt[A.atom_res[i]]?.protein;}
  else if(mode==='residues'){const ks=keyset(sys.id);if(!ks.size)throw Error('empty: no residues are selected for '+sys.name+' in the Sequence view');pick=i=>{const r=rt[A.atom_res[i]];return !!r?.protein&&ks.has(resKey(r));};}
  else if(mode==='selection'){const mask=parseSelection(opts.text??s.centerSelection,packet,ctrl,sys.id);pick=i=>mask[i]===1;}
  else return null;
  let n=0,sx=0,sy=0,sz=0;const rs=new Set();for(let i=0;i<N;i++){if(!pick(i))continue;n++;sx+=A.xyz[i*3];sy+=A.xyz[i*3+1];sz+=A.xyz[i*3+2];rs.add(A.atom_res[i]);}
  if(!n)throw Error('empty: the selection matches no atoms in '+sys.name);
  return {center:[sx/n,sy/n,sz/n],atoms:n,residues:rs.size};
 };
 ctrl.proteinRadius10=(packet,c)=>{const m=packet.meta,A=packet.arrays,rt=m.residue_table;let r=0;for(let i=0;i<m.atoms;i++){if(!rt[A.atom_res[i]]?.protein)continue;const d=Math.hypot(A.xyz[i*3]-c[0],A.xyz[i*3+1]-c[1],A.xyz[i*3+2]-c[2]);if(d>r)r=d;}return r+3;};
 // used by updateFrame; errors never escape (the last valid centre of the packet is used) and are reported once
 ctrl.centerFor10=(packet,sys)=>{try{const r=ctrl.computeCenter10(packet,sys);if(r){ctrl.centerInfo10[sys.id]={mode:s.centerMode,center:r.center,atoms:r.atoms,residues:r.residues};return r.center;}}catch(e){ctrl.centerInfo10[sys.id]={mode:s.centerMode,error:e.message};}return null;};
 const paintNote=()=>{const o=Object.entries(ctrl.centerInfo10).map(([id,v])=>{const nm=ctrl.systems.find(x=>x.id===id)?.name?.split(' (')[0]||id;return v.error?nm+': '+v.error:nm+': '+v.atoms+' atoms / '+v.residues+' residues, centre ('+v.center.map(x=>x.toFixed(1)).join(', ')+') A';});note.textContent=o.length?'Applied '+CENTER_MODES[s.centerMode]+' - '+o.join(' | '):'';};
 ctrl.paintCenter10=paintNote;
 const revert=()=>{sel.value=s.centerMode;txt.value=s.centerSelection||'';if(pbc)pbc.value=s.pbcMode||'raw';showFields();};
 const apply=async()=>{
  const mode=sel.value;
  if(pbc&&pbc.value!==(s.pbcMode||'raw')){const w=pbc.value;revert();unavailable('Periodic-boundary '+(w==='unwrap'||/unwrap/i.test(w)?'unwrap of bonded fragments':'wrapping'),/unwrap/i.test(w)?'Unwrapping bonded fragments needs topology bond information, which is not included in the demo data set (no bond guessing is done). The stored coordinates are shown as recorded. You can still choose any Center mode.':'Re-imaging molecules into the periodic box is not implemented in the web demo: the viewer renders the recorded coordinates exactly as stored. You can use "Simulation box center" or another Center mode.');return;}
  if(mode==='selection'){try{const sys=ctrl.systems[0],pk=[...ctrl.sequenceData?.values()||[]][0];const f=ctrl.lastPackets10?.[sys.id];if(f)parseSelection(txt.value,f,ctrl,sys.id);}catch(e){if(/^unsupported/.test(e.message)||/empty selection/.test(e.message)){const was=s.centerMode;revert();unavailable('This Center selection',('Not supported by the demo selection engine: '+e.message.replace(/^unsupported:\s*/,'')+'. The demo understands: protein, lipid, backbone, all, name, resname, resid N [to M], chain, segid, combined with and / or / not. Example: protein and resid 20 to 60.'));return;}}}
  s.centerMode=mode;s.centerSelection=txt.value;s.centerSegment10=segSel.value;s.centers={};
  await ctrl.requestFrame();paintNote();ctrl.changed();
  const bad=Object.values(ctrl.centerInfo10).find(v=>v.error&&/^empty/.test(v.error));if(bad){const m2=bad.error.replace(/^empty:\s*/,'');s.centerMode='box';revert();ctrl.centerInfo10={};await ctrl.requestFrame();unavailable('This Center mode',m2+'. The previous valid Center (Simulation box) was restored.');}
 };
 btn.addEventListener('click',e=>{e.stopImmediatePropagation();e.preventDefault();apply();},{capture:true,signal:ctrl.signal});
 sel.addEventListener('change',()=>{showFields();apply();},{signal:ctrl.signal});segSel.addEventListener('change',()=>apply(),{signal:ctrl.signal});
 btn.title='Apply the selected Center now';
 return ctrl;
}
