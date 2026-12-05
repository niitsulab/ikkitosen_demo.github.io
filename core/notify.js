// Notifications (design 03 5.1): info / success / warning / error.  error never disappears by itself; history keeps the last 200.
// Text is always set with textContent (no HTML is interpreted).
const LIFE={info:5000,success:5000,warning:10000,error:0};
const MAX_HISTORY=200, MAX_VISIBLE=5, SKEY='ikki.notify.history';
const ICON={info:'i',success:'✓',warning:'!',error:'✕'};
const history=[]; let region=null, bell=null, seq=0, listeners=new Set();
const btn=(label,fn,cls='')=>Object.assign(document.createElement('button'),{type:'button',textContent:label,onclick:fn,className:cls});
function ensureRegion(){
  if(region&&region.isConnected) return region;
  region=document.createElement('div'); region.id='toastRegion'; region.className='n-region';
  region.setAttribute('role','region'); region.setAttribute('aria-label','Notifications');
  document.body.append(region);
  document.getElementById('toast')?.remove();                 // the old single #toast is retired
  return region;
}
function persist(){ try{ sessionStorage.setItem(SKEY,JSON.stringify(history.map(({id,kind,text,key,details,time,count})=>({id,kind,text,key,details,time,count})).slice(-MAX_HISTORY))); }catch{} }
function restore(){ try{ for(const h of JSON.parse(sessionStorage.getItem(SKEY)||'[]')){ history.push({...h,live:false}); seq=Math.max(seq,h.id||0); } }catch{} }
restore();
export function notify(kind,text,{key=null,action=null,details=null}={}){
  if(!LIFE.hasOwnProperty(kind)) kind='info';
  text=String(text??'');
  const dup=key&&history.find(h=>h.key===key&&h.live);
  if(dup){ dup.count++; dup.time=Date.now(); dup.el?.querySelector('.n-count').replaceChildren(`×${dup.count}`); persist(); fire(); return dup; }
  const rec={id:++seq,kind,text,key,details:details??text,time:Date.now(),count:1,live:true,el:null,timer:null};
  history.push(rec); if(history.length>MAX_HISTORY) history.shift();
  const el=document.createElement('div'); el.className=`n-toast n-${kind}`; rec.el=el;
  el.setAttribute('role',kind==='error'?'alert':'status'); el.setAttribute('aria-live',kind==='error'?'assertive':'polite');
  const icon=Object.assign(document.createElement('span'),{className:'n-icon',textContent:ICON[kind]}); icon.setAttribute('aria-hidden','true');
  const txt=Object.assign(document.createElement('span'),{className:'n-text',textContent:text});
  const cnt=Object.assign(document.createElement('span'),{className:'n-count'});
  const acts=Object.assign(document.createElement('span'),{className:'n-actions'});
  const close=()=>{ rec.live=false; clearTimeout(rec.timer); el.remove(); paintBell(); fire(); };
  const x=btn('×',close,'n-close'); x.setAttribute('aria-label','Dismiss');
  if(kind==='error') acts.append(btn('Copy details',()=>navigator.clipboard?.writeText(rec.details).catch(()=>{})));
  if(action) acts.append(btn(action.label,()=>{ close(); action.run(); }));
  el.append(icon,txt,cnt,acts,x);
  if(LIFE[kind]){ const arm=()=>{ clearTimeout(rec.timer); rec.timer=setTimeout(close,LIFE[kind]); };
    el.addEventListener('mouseenter',()=>clearTimeout(rec.timer)); el.addEventListener('focusin',()=>clearTimeout(rec.timer));
    el.addEventListener('mouseleave',arm); el.addEventListener('focusout',arm); arm(); }
  ensureRegion().append(el);
  while(region.children.length>MAX_VISIBLE) region.firstElementChild.querySelector('.n-close').click();   // an error pushed out of view stays in the history
  paintBell(); persist(); fire();
  console[kind==='error'?'error':'info']('[notify]',text);
  return rec;
}
for(const k of Object.keys(LIFE)) notify[k]=(t,o)=>notify(k,t,o);
notify.history=()=>history.map(({id,kind,text,key,details,time,count,live})=>({id,kind,text,key,details,time,count,live}));
notify.active=()=>history.filter(h=>h.live).length;
notify.clearHistory=()=>{ for(const h of history) if(h.live) h.el?.remove(); history.length=0; persist(); paintBell(); fire(); };
notify.onChange=fn=>{ listeners.add(fn); return ()=>listeners.delete(fn); };
const fire=()=>{ for(const f of listeners){ try{f()}catch{} } };
/** guard for async event handlers: AbortError is silent, everything else becomes an error notification (replaces safe()/listen()) */
notify.guard=fn=>(...a)=>Promise.resolve().then(()=>fn(...a)).catch(e=>{ if(e?.name!=='AbortError') notify.error(e?.message||String(e),{details:e?.stack}); });
export function paintBell(){
  bell=document.getElementById('notifyBell'); if(!bell) return;
  const n=notify.active(); bell.textContent=n?`Notices ${n}`:'Notices'; bell.dataset.active=String(n);
  bell.setAttribute('aria-label',`Notifications (${n} active)`); bell.title=`Notifications (${n} active)`;
}
export const toast=t=>notify.info(t);
/** Old toast(text) callers: failures are recognised by wording so they stay on screen (stage E7 replaces the calls with notify.error). */
export const FAILURE_WORDING=/\b(fail(ed|ure)?|error|cannot|could not|unable|invalid|exception|not found|refused|denied|expired)\b/i;
export const legacyToast=t=>FAILURE_WORDING.test(String(t))?notify.error(t):notify.info(t);
