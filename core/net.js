// Connection awareness (design 03 8.6): RTT probe on the public /api/health, one "connection lost" warning, adaptive polling interval.
import {notify} from './notify.js';
const state={rtt:null,online:true,fails:0,timer:null,listeners:new Set()};
export const net={
  get rtt(){ return state.rtt; }, get online(){ return state.online; },
  /** how long a poller should wait: slower on a slow link or a hidden tab */
  pollInterval(base=180){ if(document.hidden) return Math.max(base,2000); const r=state.rtt||0; return r>300?Math.max(base,1000):r>120?Math.max(base,500):base; },
  async probe(){
    const t0=performance.now();
    try{ const r=await fetch('/api/health',{cache:'no-store'}); if(!r.ok) throw new Error(String(r.status)); state.rtt=Math.round(performance.now()-t0); state.fails=0; if(!state.online){ state.online=true; notify.success('Connection to the local server restored.',{key:'net:up'}); emit(); } }
    catch{ state.fails++; if(state.online&&state.fails>=2){ state.online=false; notify.warning('Lost connection to the local server. Check that IkkiTosen is still running.',{key:'net:down'}); emit(); } }
    return state.rtt;
  },
  start(every=15000){ clearInterval(state.timer); state.timer=setInterval(()=>{ if(!document.hidden) net.probe(); },every); document.addEventListener('visibilitychange',()=>{ if(!document.hidden) net.probe(); }); },
  stop(){ clearInterval(state.timer); },
  onChange:fn=>{ state.listeners.add(fn); return ()=>state.listeners.delete(fn); },
};
const emit=()=>{ for(const f of state.listeners){ try{f(state.online)}catch{} } };
