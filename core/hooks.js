// Hook mechanism (design 03 4.2): one base implementation per member plus before / around / after hooks with explicit order and id.
// Order: ascending `order`; for `around`, the LOWEST order is the outermost wrapper (runs first, finishes last).
// A second registration with the same id is ignored.  `?hooktrace` logs every hook call.
import {notify} from './notify.js';
export function createHooks(owner){
  const reg=new Map(); const trace=()=>new URLSearchParams(location.search).has('hooktrace');
  const slot=n=>{ if(!reg.has(n)) reg.set(n,{impl:null,sync:false,before:[],after:[],around:[],ids:new Set()}); return reg.get(n); };
  const add=(kind,n,fn,{id,order=0}={})=>{ const s=slot(n); const key=id?`${kind}:${id}`:null; if(key){ if(s.ids.has(key)) return false; s.ids.add(key); }
    s[kind].push({fn,order,id}); s[kind].sort((a,b)=>a.order-b.order); return true; };
  const hooks={
    /** async member (default) */
    define(name,impl){ const s=slot(name); s.impl=impl; s.sync=false;
      owner[name]=async(...a)=>{
        for(const h of s.before){ trace()&&console.debug('[hook] before',name,h.id); if(await h.fn(...a)===false) return; }
        let call=(...x)=>s.impl(...x);
        for(const h of [...s.around].reverse()){ const next=call; call=(...x)=>h.fn(next,...x); }
        const out=await call(...a);
        for(const h of s.after){ trace()&&console.debug('[hook] after',name,h.id); try{ await h.fn(out,...a); }catch(e){ console.error('[hook] after failed',name,h.id,e); notify.error(`UI extension "${h.id||name}" failed: ${e.message}`,{key:'hook:'+name,details:e.stack}); } }
        return out; };
      return owner[name]; },
    /** synchronous member (sequenceFor, renderCards, setTheme ...): hooks must be synchronous; a returned Promise is reported and ignored */
    defineSync(name,impl){ const s=slot(name); s.impl=impl; s.sync=true;
      owner[name]=(...a)=>{
        const chk=(r,h)=>{ if(r&&typeof r.then==='function'){ console.error('[hook] async hook on a sync member',name,h.id); return undefined; } return r; };
        for(const h of s.before) if(chk(h.fn(...a),h)===false) return;
        let call=(...x)=>s.impl(...x);
        for(const h of [...s.around].reverse()){ const next=call; call=(...x)=>chk(h.fn(next,...x),h); }
        const out=call(...a);
        for(const h of s.after){ try{ chk(h.fn(out,...a),h); }catch(e){ console.error('[hook] after failed',name,h.id,e); } }
        return out; };
      return owner[name]; },
    /** take over an existing method as the base implementation (stage 1: the old wrapper chain stays untouched underneath) */
    adopt(name,{sync=false}={}){ const f=owner[name]; if(typeof f!=='function') throw new Error(`cannot adopt ${name}`); return hooks[sync?'defineSync':'define'](name,f.bind(owner)); },
    before:(n,fn,o)=>add('before',n,fn,o), after:(n,fn,o)=>add('after',n,fn,o), around:(n,fn,o)=>add('around',n,fn,o),
    run:(n,...a)=>{ const s=reg.get(n); if(!s) return; for(const h of s.after){ try{ h.fn(undefined,...a); }catch(e){ console.error('[hook] run failed',n,h.id,e); } } },
    list:()=>Object.fromEntries([...reg].map(([k,v])=>[k,{sync:v.sync,before:v.before.map(h=>h.id),around:v.around.map(h=>h.id),after:v.after.map(h=>h.id)}])),
  };
  return hooks;
}
/** dispose through one AbortController */
export function installLifecycle(ctrl){
  const fns=[]; ctrl.abort??=new AbortController(); ctrl.onDispose=fn=>{ fns.push(fn); return fn; };
  const prev=ctrl.dispose?.bind(ctrl);
  ctrl.dispose=()=>{ ctrl.closed=true; try{ctrl.abort.abort()}catch{} for(const f of fns.reverse()){ try{f()}catch(e){console.error(e)} } prev?.(); };
}
