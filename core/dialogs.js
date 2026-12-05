// Dialogs on the existing <dialog id="dialog"> (design 03 5.4).  Old code that writes #dialogBody and calls showModal() directly gets the same
// focus restore through installDialogA11y() (a one-time patch of HTMLDialogElement.showModal).
const dlg=()=>document.getElementById('dialog');
const openers=new WeakMap();
export function installDialogA11y(){
  if(HTMLDialogElement.prototype.__ikkiPatched) return; Object.defineProperty(HTMLDialogElement.prototype,'__ikkiPatched',{value:true});
  const orig=HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal=function(...a){
    const was=this.open; if(!was) openers.set(this,document.activeElement instanceof HTMLElement?document.activeElement:null);
    const r=orig.apply(this,a);
    if(!was){ label(this); this.addEventListener('close',()=>{ const o=openers.get(this); openers.delete(this); if(o?.isConnected) o.focus?.(); },{once:true}); }
    return r;
  };
  const d=dlg(); if(d){ const c=d.querySelector('#dialogClose'); c?.setAttribute('aria-label','Close'); }
}
function label(d){ const h=d.querySelector('#dialogBody h2, #dialogBody h3'); if(h){ h.id=h.id||'dialogTitle'; d.setAttribute('aria-labelledby',h.id); } else d.setAttribute('aria-label','Dialog'); }
export function open(title,bodyNode){
  const d=dlg(); if(!d) throw new Error('dialog element missing');
  const h=Object.assign(document.createElement('h2'),{id:'dialogTitle',textContent:title});
  d.querySelector('#dialogBody').replaceChildren(h,...(bodyNode?[bodyNode]:[]));
  d.setAttribute('aria-labelledby','dialogTitle');
  if(!d.open) d.showModal();            // opener is captured by the patched showModal
  (d.querySelector('[data-autofocus]')||d.querySelector('#dialogClose'))?.focus();
  return d;
}
export const close=()=>{ const d=dlg(); if(d?.open) d.close(); };
/** Danger dialogs: Cancel has the initial focus, the action button carries a verb.  Resolves true / false (Esc and the close button are false). */
export function confirm({title='Confirm',message='',confirm:label='OK',cancel='Cancel',danger=false}={}){
  return new Promise(res=>{
    const body=document.createElement('div');
    const p=Object.assign(document.createElement('p'),{className:'dlg-msg',textContent:message});
    const row=Object.assign(document.createElement('div'),{className:'row dlg-actions'});
    const no=Object.assign(document.createElement('button'),{type:'button',textContent:cancel});
    const yes=Object.assign(document.createElement('button'),{type:'button',textContent:label,className:danger?'danger':'primary'});
    no.dataset.autofocus=''; row.append(no,yes); body.append(p,row);
    const d=dlg(); let done=false; const finish=v=>{ if(done) return; done=true; d.removeEventListener('close',onClose); res(v); if(d.open) d.close(); };
    const onClose=()=>finish(false);
    no.onclick=()=>finish(false); yes.onclick=()=>finish(true); d.addEventListener('close',onClose);
    open(title,body);
  });
}
/** E6: replacement for the native window.confirm() (theme-aware, keyboard-safe, own <dialog> so it can sit on top of another open dialog).
    Resolves true / false (Esc, backdrop-less close and Cancel are false); Cancel has the initial focus. */
export function ask(message,{title='Confirm',confirm:label='OK',cancel='Cancel',danger=false}={}){
  return new Promise(res=>{
    const d=document.createElement('dialog'); d.className='ask-dialog'; d.setAttribute('aria-labelledby','askTitle'); d.setAttribute('aria-describedby','askMsg'); d.setAttribute('role','alertdialog');
    const h=Object.assign(document.createElement('h2'),{id:'askTitle',textContent:title});
    const p=Object.assign(document.createElement('p'),{id:'askMsg',className:'dlg-msg',textContent:String(message)});
    const row=Object.assign(document.createElement('div'),{className:'row dlg-actions'});
    const no=Object.assign(document.createElement('button'),{type:'button',textContent:cancel});
    const yes=Object.assign(document.createElement('button'),{type:'button',textContent:label,className:danger?'danger':'primary'});
    row.append(no,yes); d.append(h,p,row); document.body.append(d);
    let result=false; no.onclick=()=>d.close(); yes.onclick=()=>{ result=true; d.close(); };
    d.addEventListener('close',()=>{ d.remove(); res(result); },{once:true});
    d.showModal(); no.focus();
  });
}
const IS_MAC=/Mac|iP(hone|ad)/.test(navigator.platform||'');
export const keyLabel=k=>String(k).replace('Mod+',IS_MAC?'⌘':'Ctrl+').replace('Digit','').replace(/^ $/,'Space').replace('ArrowLeft','←').replace('ArrowRight','→').replace('ArrowUp','↑').replace('ArrowDown','↓');
export function shortcuts(rows,app='all'){
  const t=document.createElement('table'); t.className='keys-table';
  const head=t.createTHead().insertRow(); for(const h of ['Key','Action','Where']) head.append(Object.assign(document.createElement('th'),{textContent:h}));
  const tb=t.createTBody();
  for(const r of rows.filter(r=>r.scope==='all'||app==='all'||r.scope===app)){
    const tr=tb.insertRow(); const k=document.createElement('kbd'); k.textContent=keyLabel(r.keys);
    tr.insertCell().append(k); tr.insertCell().textContent=r.label; tr.insertCell().textContent=r.scope==='all'?'Both':r.scope==='showgn'?'ShowGN':'SomaTO';
  }
  const wrap=document.createElement('div'); wrap.append(t); open('Keyboard shortcuts',wrap); return wrap;
}
