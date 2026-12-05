// E4 / design 03 section 7: ONE residue key, ONE selection controller, ONE pointer handler for every sequence view (Sequence strips, Align rows, SomaTO grid, 3D pick).
// State stays in the two existing places: s.residueSelections[systemId] (key array) and the highlight text derived from it (3D reads that).

import {residueKey,normalizeKey,normalizeKeys,keysToHighlight,migrateSelections} from './keys.js';
export {residueKey,normalizeKey,normalizeKeys,keysToHighlight,migrateSelections};

export const modeOf=e=>{ const mod=!!(e.ctrlKey||e.metaKey); return e.shiftKey&&mod?'remove':mod?'add':e.shiftKey?'extend':'replace'; };
/** Pure: the key set a drag describes.  range(a,b) takes two cells and returns keys (Gap columns are never included by the caller). */
export function computeSelection(d,range){
  const from=d.mode==='extend'?(d.anchor||d.start):d.start, keys=new Set(range(from,d.last));
  if(d.mode==='replace') return keys;
  if(d.mode==='remove'){ const r=new Set(d.base); for(const k of keys) r.delete(k); return r; }
  return new Set([...d.base,...keys]);
}

export class SelectionController{
  /** adapter.write(sid,keys): copy keys into the app's state fields; adapter.refresh(sid): redraw 3D once (not called while previewing). */
  constructor(ctrl,adapter){ this.ctrl=ctrl; this.adapter=adapter; this.views=new Set(); this.preview=null; this.anchor=null; this.suppressClick=false; this.commits=0; this.dragging=false; this.afterDrag=null; ctrl.s.residueSelections??={}; }
  subscribe(view){ this.views.add(view); return ()=>this.views.delete(view); }
  get(sid){ return this.preview?.sid===sid?new Set(this.preview.keys):new Set(this.ctrl.s.residueSelections[sid]||[]); }
  enabled(sid){ return this.ctrl.s.sequenceSelectEnabled143?.[sid]!==false; }       // `Select OFF` System
  _paint(sid,set){ for(const v of this.views){ try{ v.paint(sid,set); }catch(e){ console.error(e); } } }
  setPreview(sid,keys){ this.preview={sid,keys:new Set(keys)}; this._paint(sid,this.preview.keys); }
  cancelPreview(){ const p=this.preview; this.preview=null; if(p) this._paint(p.sid,this.get(p.sid)); }
  commit(sid,keys,{final=true,source='?',undoLabel='Selection changed',record=true,refresh=true}={}){
    const c=this.ctrl; if(!this.enabled(sid)) return;
    const next=normalizeKeys(keys), before=[...(c.s.residueSelections[sid]||[])];
    if(!final){ this.setPreview(sid,next); return; }
    this.preview=null; this.adapter.write(sid,next); this.commits++; this._paint(sid,new Set(next));
    if(record&&(before.length!==next.length||before.some((k,i)=>k!==next[i]))) this.adapter.undo?.push(undoLabel,()=>this.commit(sid,next,{source:'redo',record:false}),()=>this.commit(sid,before,{source:'undo',record:false}));
    try{ this.adapter.announce?.(`${next.length} residues selected`); }catch{}
    if(refresh) this.adapter.refresh?.(sid,source);
  }
  toggle(sid,key,opts){ const s=this.get(sid); s.has(key)?s.delete(key):s.add(key); this.commit(sid,[...s],opts); }
  clear(sid,opts={}){ this.commit(sid,[],{undoLabel:'Cleared selection',source:'clear',...opts}); }
  /** The one 3D pick: picked={id,residue}.  A plain click toggles; Shift/Ctrl/Cmd adds. */
  pickResidue(sid,r,event,opts={}){
    if(!r||r.protein===false) return false; const key=residueKey(r), set=this.get(sid);
    if(event&&(event.shiftKey||event.ctrlKey||event.metaKey)){ set.add(key); this.commit(sid,[...set],{source:'3d',...opts}); } else this.toggle(sid,key,{source:'3d',...opts});
    return true;
  }
}

/** Pointer handling shared by every view.  Views give: cellAt(el)->{index,key,...}|null, range(cellA,cellB)->keys.
 *  get()/preview()/commit() default to the controller; a plain {get,onChange} pair is accepted for non-residue strips (Align fit residues, consensus). */
export function bindPointerSelect(host,{sid:sid0,cellAt,range,selection,get,onPreview,onCommit,enabled=()=>true,signal}){
  const MOVE=5, EDGE=24; let drag=null;
  const sidOf=c=>c?.sid??sid0;                                   // the SomaTO grid has one row per System: the cell says which
  const getSet=sid=>selection?selection.get(sid):new Set(get());
  const ok=sid=>enabled()&&(!selection||selection.enabled(sid));
  const hit=e=>{ const el=document.elementFromPoint(e.clientX,e.clientY); return el&&host.contains(el)?cellAt(el):null; };
  const setPrev=(sid,k)=>selection?selection.setPreview(sid,k):onPreview?.([...k]);
  const cancelPrev=sid=>selection?selection.cancelPreview():onPreview?.([...getSet(sid)]);
  const doCommit=(sid,k,source)=>selection?selection.commit(sid,[...k],{source}):onCommit?.([...k]);
  const anchorOf=sid=>selection?(selection.anchor?.sid===sid?selection.anchor.cell:null):host._anchor;
  const setAnchor=(sid,c)=>{ if(selection) selection.anchor={sid,cell:c}; else host._anchor=c; };
  const suppress=v=>{ if(selection) selection.suppressClick=v; else host._suppress=v; }, suppressed=()=>selection?selection.suppressClick:host._suppress;
  host.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.pointerType==='touch') return;
    const cell=cellAt(e.target),sid=sidOf(cell); if(!cell||!ok(sid)) return; e.preventDefault(); suppress(false);
    drag={id:e.pointerId,sid,x:e.clientX,y:e.clientY,start:cell,last:cell,moved:false,base:getSet(sid),mode:modeOf(e),anchor:anchorOf(sid)||cell};
    host.setPointerCapture?.(e.pointerId); if(selection) selection.dragging=true;
  },{signal});
  host.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id) return;
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<MOVE) return;
    drag.moved=true; const cell=hit(e); if(cell&&sidOf(cell)===drag.sid) drag.last=cell;
    setPrev(drag.sid,computeSelection(drag,range)); autoScroll(host,e,EDGE);
  },{signal});
  const endDrag=()=>{ if(!selection) return; selection.dragging=false; const f=selection.afterDrag; selection.afterDrag=null; if(f) setTimeout(f,0); };
  const finish=(e,cancel)=>{
    if(!drag||e.pointerId!==drag.id) return; const d=drag; drag=null; try{ host.releasePointerCapture?.(e.pointerId); }catch{} endDrag();
    if(cancel){ cancelPrev(d.sid); return; }
    suppress(true); setAnchor(d.sid,d.start);
    if(!d.moved){ cancelPrev(d.sid); const s=d.base; s.has(d.start.key)?s.delete(d.start.key):s.add(d.start.key); doCommit(d.sid,s,'click'); return; }   // click = toggle
    doCommit(d.sid,computeSelection(d,range),'drag');
  };
  host.addEventListener('pointerup',e=>finish(e,false),{signal});
  host.addEventListener('pointercancel',e=>finish(e,true),{signal});
  host.addEventListener('lostpointercapture',e=>{ if(drag) finish(e,true); },{signal});
  host.addEventListener('click',e=>{                 // the pointer path already handled mouse clicks; keyboard (detail 0) and touch taps toggle here
    if(suppressed()){ suppress(false); e.preventDefault(); return; }
    const cell=cellAt(e.target),sid=sidOf(cell); if(!cell||!ok(sid)) return; e.preventDefault();
    if(e.detail===0||e.pointerType==='touch'){ const s=getSet(sid); s.has(cell.key)?s.delete(cell.key):s.add(cell.key); doCommit(sid,s,'key'); }
  },{signal});
  host.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||!selection) return; const c=cellAt(e.target),sid=sidOf(c)??sid0; if(sid==null||!selection.enabled(sid)) return;
    if(drag){ drag=null; endDrag(); selection.cancelPreview(); e.preventDefault(); } else if(selection.get(sid).size){ selection.clear(sid); e.preventDefault(); }
  },{signal});
  // Esc while a drag is in progress (focus is not on the strip then) abandons it
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&drag){ drag=null; endDrag(); try{ (selection||{cancelPreview:()=>cancelPrev(sid0)}).cancelPreview(); }catch{} } },{signal,capture:true});
  signal?.addEventListener('abort',()=>{ drag=null; endDrag(); },{once:true});
}
function autoScroll(host,e,EDGE){
  const r=host.getBoundingClientRect(); let dx=0;
  if(e.clientX<r.left+EDGE) dx=-Math.min(18,(r.left+EDGE-e.clientX)/2); else if(e.clientX>r.right-EDGE) dx=Math.min(18,(e.clientX-(r.right-EDGE))/2);
  if(dx) requestAnimationFrame(()=>{ host.scrollLeft+=dx; });
}
