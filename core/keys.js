// Keyboard layer (design 03 5.3): ONE document keydown listener; bindings are registered per app.
// Disabled while typing, in IME composition, inside widgets that own the key, and inside an open dialog.
const IS_MAC=/Mac|iP(hone|ad)/.test(navigator.platform||''); const MOD=IS_MAC?'metaKey':'ctrlKey';
const typing=t=>t instanceof Element&&!!t.closest('input,textarea,select,[contenteditable="true"],[contenteditable=""]');
const widget=t=>t instanceof Element&&!!t.closest('[role=slider],[role=separator],[role=tab],[role=tablist],dialog[open]');
const bindings=[];     // {keys, scope:'all'|'showgn'|'somato', label, run(ctrl,e), when?(ctrl,e)}
export function bind(spec){ const i=bindings.findIndex(b=>b.keys===spec.keys&&b.scope===spec.scope); if(i>=0) bindings.splice(i,1); bindings.push(spec); return spec; }
export const unbind=(keys,scope)=>{ const i=bindings.findIndex(b=>b.keys===keys&&b.scope===scope); if(i>=0) bindings.splice(i,1); };
export const list=()=>bindings.map(({keys,scope,label})=>({keys,scope,label}));
/** normalised key name of an event: [Mod+][Shift+]<Digit1 | char | Key name> */
export function keyOf(e){
  const base=e.code&&e.code.startsWith('Digit')?e.code:(e.key.length===1?e.key.toLowerCase():e.key);
  const symbol=e.key.length===1&&!/[a-z]/i.test(e.key)&&!(e.code||'').startsWith('Digit');   // '?' already carries Shift in its character
  const shift=e.shiftKey&&!symbol?'Shift+':'';
  return (e[MOD]?'Mod+':'')+shift+base;
}
let installed=false;
export function installKeys(getCtrl,getApp){
  if(installed) return; installed=true;
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.keyCode===229||typing(e.target)||widget(e.target)) return;
    if(e.altKey||(e.ctrlKey&&!e[MOD])) return;
    const app=getApp?.()||'all', ctrl=getCtrl?.(), k=keyOf(e);
    const onButton=e.target instanceof Element&&!!e.target.closest('button,a,summary');
    for(const b of bindings){
      if(b.scope!=='all'&&b.scope!==app) continue; if(b.keys!==k) continue;
      if(onButton&&(e.key===' '||e.key==='Enter')) return;                 // native click wins
      if(b.scope!=='all'&&(!ctrl||ctrl.closed)) continue;                  // app bindings need a live controller
      if(b.when&&!b.when(ctrl,e)) continue;
      e.preventDefault(); b.run(ctrl,e); return;
    }
  });
}
