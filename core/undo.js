// Undo in three classes (design 03 5.5).  A: run now + Undo (UI state only).  B: deferred server commit + Undo.  C: confirmation dialog (cannot be undone: see dialogs.confirm).
import {notify} from './notify.js';
const stack=[], redoStack=[], MAX=50, pending=new Set();
export const undo={
  push(label,doFn,undoFn){ stack.push({label,doFn,undoFn}); redoStack.length=0; if(stack.length>MAX) stack.shift(); },
  async undo(){ const e=stack.pop(); if(!e){ notify.info('Nothing to undo'); return false; } await e.undoFn(); redoStack.push(e); notify.info(`Undid: ${e.label}`); return true; },
  async redo(){ const e=redoStack.pop(); if(!e){ notify.info('Nothing to redo'); return false; } await e.doFn(); stack.push(e); return true; },
  /** class A */
  async run(label,doFn,undoFn){ await doFn(); this.push(label,doFn,undoFn); notify.info(label,{key:'undo:'+label,action:{label:'Undo',run:()=>this.undo()}}); },
  /** class B: hideFn now, commitFn after `ms` unless Undo (showFn) is used.  Pending commits are flushed on page close. */
  defer(label,hideFn,showFn,commitFn,ms=10000){
    hideFn(); let done=false, t=null;
    const commit=async()=>{ if(done) return; done=true; clearTimeout(t); pending.delete(commit);
      try{ await commitFn(); }catch(e){ showFn(); notify.error(`${label}: failed (${e?.message||e})`,{action:{label:'Retry',run:()=>undo.defer(label,hideFn,showFn,commitFn,0)}}); } };
    pending.add(commit); t=setTimeout(commit,ms);
    notify.info(label,{action:{label:'Undo',run:()=>{ if(done) return; done=true; clearTimeout(t); pending.delete(commit); showFn(); }}});
    return commit;
  },
  flush(){ for(const c of [...pending]) c(); },
  pendingCount:()=>pending.size,
  depth:()=>({undo:stack.length,redo:redoStack.length}),
  clear(){ stack.length=0; redoStack.length=0; },
};
addEventListener('beforeunload',()=>undo.flush());
