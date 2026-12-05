// UI preferences independent of the workspace (design 03 5.2.2): localStorage 'ikki.prefs.v1' + server PUT /api/ui-prefs (<config>/ui_prefs.json).
export const KEY='ikki.prefs.v1';
export const PREF_KEYS=['theme','ui.detail.height','ui.detail.visible','ui.graph','ui.timeline','ui.sidebar.open','ui.a11y'];
const get=(o,p)=>p.split('.').reduce((a,k)=>a?.[k],o);
const set=(o,p,v)=>{ const ks=p.split('.'),l=ks.pop(); let a=o; for(const k of ks){ if(a[k]==null||typeof a[k]!=='object') a[k]={}; a=a[k]; } a[l]=v; };
const safe=(f,d)=>{ try{ return f(); }catch{ return d; } };            // private window / blocked storage must not break the app
let cache={}, timer=null, remoteApi=null;
export const prefs={
  load(){ cache=safe(()=>JSON.parse(localStorage.getItem(KEY)||'{}'),{}); if(!cache||typeof cache!=='object') cache={}; return cache; },
  /** merge the server copy below the local one (the local copy is the most recent edit of this browser) */
  async loadRemote(api){ remoteApi=api; try{ const r=await api('/api/ui-prefs'); if(r&&typeof r==='object') cache={...r,...cache,ui:{...(r.ui||{}),...(cache.ui||{})}}; }catch{} return cache; },
  get:p=>get(cache,p),
  set(p,v){ set(cache,p,structuredClone(v)); safe(()=>localStorage.setItem(KEY,JSON.stringify(cache))); this.flush(); },
  all:()=>structuredClone(cache),
  applyDefaults(s){ for(const p of PREF_KEYS){ const v=get(cache,p); if(v!==undefined&&get(s,p)===undefined) set(s,p,structuredClone(v)); } },
  capture(s){ for(const p of PREF_KEYS){ const v=get(s,p); if(v!==undefined) set(cache,p,structuredClone(v)); } safe(()=>localStorage.setItem(KEY,JSON.stringify(cache))); },
  flush(api=remoteApi){ clearTimeout(timer); if(!api) return; timer=setTimeout(()=>{ api('/api/ui-prefs',cache,{method:'PUT'}).catch(()=>{}); },300); },
};
