// E5 / design 03 5.5: the Clear select + "Clear..." button become three explicit buttons.  The old select and button stay in the DOM (hidden)
// and the old ctrl.clear() chain still does the work, so every wrapper (suite120, pore121, gallery117) keeps running.  Native confirm() is replaced
// by dialogs.confirm; ShowGUN.clear() itself now uses ask() and skips it for the synchronous call that follows our own confirmation (E6).
import {notify} from '../core/notify.js';
import * as dialogs from '../core/dialogs.js';
import {undo} from '../core/undo.js';
export function installClear(ctrl){
  const sel=document.getElementById('clearChoice'), old=document.getElementById('clearButton'); if(!sel||!old||document.getElementById('clearDrawing143')) return;
  const sec=sel.closest('.section'); sel.hidden=true; old.hidden=true;
  const mk=(id,text,cls,title)=>Object.assign(document.createElement('button'),{id,type:'button',textContent:text,className:cls,title});
  const row=document.createElement('div'); row.className='clear-row143';
  const bDraw=mk('clearDrawing143','Clear drawing','','Hide the 3D drawing. Nothing is deleted; Undo brings it back.');
  const bAna=mk('clearAnalyses143','Clear analyses...','','Remove computed analyses from this workspace');
  const bAll=mk('clearAll143','Clear all data...','danger','Remove all loaded designs and analyses from this workspace');
  row.append(bDraw,bAna,bAll); sec.prepend(row);
  const run=async what=>{ sel.value=what; ctrl.__askDone143=true; let p; try{ p=ctrl.clear(); }finally{ ctrl.__askDone143=false; } return p; };   // E6: ShowGUN.clear() asks via core/dialogs ask(); the flag says "already confirmed above" (read synchronously)
  bDraw.onclick=notify.guard(()=>undo.run('Cleared the drawing',()=>run('drawing'),async()=>{ ctrl.s.drawingHidden=false; await ctrl.rebuild(); ctrl.changed(); }));
  bAna.onclick=notify.guard(async()=>{
    const n=ctrl.s.history?.length||0;
    if(await dialogs.confirm({title:'Clear analyses?',message:`Remove ${n.toLocaleString()} computed ${n===1?'analysis':'analyses'} from this workspace. Loaded designs and source files are not deleted. This cannot be undone.`,confirm:'Clear analyses',danger:true})) await run('analyses');
  });
  bAll.onclick=notify.guard(async()=>{
    const n=ctrl.rows?.length||0;
    if(await dialogs.confirm({title:'Clear all data?',message:`Remove ${n.toLocaleString()} loaded design${n===1?'':'s'} and all computed analyses from this workspace. Source files are not deleted. This cannot be undone.`,confirm:'Clear all data',danger:true})) await run('all');
  });
}
