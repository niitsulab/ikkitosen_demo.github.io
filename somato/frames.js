// Frame source for SomaTO playback (design 02 6.8, stage D4 API): one cache, one in-flight map, topology_id so that only the coordinates travel after the
// first packet of a (System, selection), and POST /api/somato/frames/{sid} for a small look-ahead.  The consumers (worker.build, fitPackets, the
// sequence code) still receive a complete EIDOS packet: mergePacket() rebuilds it from the cached topology + the coordinate-only packet.
import {api} from '../common.js';
import {decode} from '../geometry.js';

const enc=new TextEncoder(),dec=new TextDecoder();
const SS='CHE';
/** frame index of `time` for a System: the same rule as somato/core.py frame_for_time (nearest stored frame; null = outside the stored interval) */
export function frameIndex(sys,time){
  const dynamic=sys?.has_trajectory===true||(sys?.has_trajectory==null&&!!sys?.trajectory);
  if(!dynamic) return 0;
  const t0=Number(sys.t0),dt=Number(sys.dt),n=Number(sys.frames); if(!(dt>0)||!(n>0)||!Number.isFinite(Number(time))) return null;
  const eps=Math.max(1e-9,Math.abs(dt)*1e-8),end=t0+(n-1)*dt;
  if(time<t0-eps||time>end+eps) return null;
  return Math.min(n-1,Math.max(0,Math.floor((time-t0)/dt+0.5)));
}
/** keep what is static in a full packet (everything except xyz / ca): the table meta and the raw bytes of the per-atom arrays */
export function topologyOf(buffer){
  const p=decode(buffer),meta={...p.meta}; const fields=meta.fields; delete meta.fields;
  const statics={};
  for(const [k,f] of Object.entries(fields)){ if(k==='xyz'||k==='ca') continue;
    const a=p.arrays[k]; statics[k]={dtype:f.dtype,shape:f.shape,data:new Uint8Array(a.buffer.slice(a.byteOffset,a.byteOffset+f.bytes))}; }
  return {id:meta.topology_id,meta,statics};
}
/** full EIDOS packet (as the server sends it for a client without topology_id) from the cached topology + a coordinate-only packet */
export function mergePacket(topo,coordBuffer){
  const c=decode(coordBuffer),fmeta={...c.meta}; delete fmeta.fields;
  const rt=topo.meta.residue_table,ss=c.arrays.ss_code;
  const residue_table=ss?rt.map((r,i)=>({...r,ss:SS[ss[i]]??r.ss})):rt;
  const meta={...topo.meta,...fmeta,residue_table,topology_included:true};
  const parts=[],fields={}; let offset=0;
  const add=(k,dtype,shape,bytes)=>{ const pad=(4-offset%4)%4; if(pad){ parts.push(new Uint8Array(pad)); offset+=pad; } fields[k]={offset,dtype,shape,bytes:bytes.byteLength}; parts.push(bytes); offset+=bytes.byteLength; };
  for(const [k,f] of Object.entries(topo.statics)) add(k,f.dtype,f.shape,f.data);
  for(const k of ['xyz','ca']){ const a=c.arrays[k],f=c.meta.fields[k]; add(k,f.dtype,f.shape,new Uint8Array(a.buffer,a.byteOffset,f.bytes)); }
  let head=enc.encode(JSON.stringify({...meta,fields})); const padH=(4-head.length%4)%4; if(padH){ const h=new Uint8Array(head.length+padH); h.set(head); h.fill(32,head.length); head=h; }
  const out=new Uint8Array(16+head.length+offset); out.set(new Uint8Array(coordBuffer,0,8),0);
  const dv=new DataView(out.buffer); dv.setUint32(8,head.length,true); dv.setUint32(12,offset,true); out.set(head,16);
  let at=16+head.length; for(const part of parts){ out.set(part,at); at+=part.byteLength; }
  return out.buffer;
}
/** split a batch response: [u32 count][u32 json_len][json {frames:[{time,offset,length}]}][packets...] */
export function splitBatch(buffer){
  const dv=new DataView(buffer),count=dv.getUint32(0,true),n=dv.getUint32(4,true),head=JSON.parse(dec.decode(new Uint8Array(buffer,8,n))),base=8+n;
  if(head.frames.length!==count) throw new Error('Malformed frame batch');
  return head.frames.map(f=>({time:f.time,buffer:buffer.slice(base+f.offset,base+f.offset+f.length)}));
}

export class FrameSource{
  constructor(ctrl,{limitBytes,maxFrames=96,ahead=4}={}){
    this.ctrl=ctrl; this.cache=new Map(); this.bytes=0; this.inflight=new Map(); this.topos=new Map(); this.busy=new Set();
    const memGB=Math.max(2,Number(navigator.deviceMemory)||8);
    this.limit=limitBytes??Math.min(256,Math.max(64,memGB*32))*1024*1024; this.max=maxFrames; this.aheadCount=ahead;
    this.stats={single:0,batch:0,hits:0,joined:0,merged:0,full:0,errors:0,prefetched:0};
  }
  _key(sys,idx,sel,d,lang){ return [sys.id,idx,sel,lang,d.pbc,d.center_mode,d.center_selection].join('|'); }
  _tkey(sys,sel,lang){ return [sys.id,sel,lang].join('|'); }
  _put(k,b){ if(this.cache.has(k)){ this.bytes-=this.cache.get(k).byteLength; this.cache.delete(k); } this.cache.set(k,b); this.bytes+=b.byteLength;
    while((this.bytes>this.limit||this.cache.size>this.max)&&this.cache.size>1){ const x=this.cache.keys().next().value; this.bytes-=this.cache.get(x).byteLength; this.cache.delete(x); } }
  clear(){ this.cache.clear(); this.bytes=0; }
  /** turn one server packet into a full packet; learns the topology of the first full packet */
  _accept(sys,sel,lang,buffer){
    const meta=decode(buffer).meta,tk=this._tkey(sys,sel,lang);
    if(meta.topology_included===false){
      const topo=this.topos.get(tk);
      if(!topo||topo.id!==meta.topology_id) return null;          // the table changed under us: caller refetches a full packet
      this.stats.merged++; return mergePacket(topo,buffer);
    }
    this.stats.full++;
    if(meta.topology_id) this.topos.set(tk,topologyOf(buffer));
    return buffer;
  }
  async _single(sys,time,sel,d,lang,useTopo=true){
    const tk=this._tkey(sys,sel,lang),tid=useTopo?this.topos.get(tk)?.id:undefined;
    this.stats.single++;
    const res=await api('/api/somato/frame/'+sys.id,{time,selection:sel,language:lang,...d,...(tid?{topology_id:tid}:{})},{raw:true,signal:this.ctrl.signal});
    if(res.status===204) return null;
    const raw=await res.arrayBuffer(),full=this._accept(sys,sel,lang,raw);
    return full||this._single(sys,time,sel,d,lang,false);
  }
  /** one packet (a complete EIDOS buffer) or null outside the stored interval */
  async get(sys,time,sel,d,lang='vmd'){
    const idx=frameIndex(sys,time); if(idx==null) return null;
    const k=this._key(sys,idx,sel,d,lang),hit=this.cache.get(k);
    if(hit){ this.cache.delete(k); this.cache.set(k,hit); this.stats.hits++; return hit; }
    const pending=this.inflight.get(k);
    if(pending){ this.stats.joined++; const b=await pending.catch(()=>null); if(b) return b; if(this.cache.has(k)) return this.cache.get(k); }
    const p=this._single(sys,time,sel,d,lang).then(b=>{ if(b) this._put(k,b); return b; });
    this.inflight.set(k,p); p.finally(()=>{ if(this.inflight.get(k)===p) this.inflight.delete(k); }).catch(()=>{});
    return p;
  }
  /** fetch several frames of one System in one round trip and cache them (no-op while the topology is unknown or a batch is running) */
  async batch(sys,times,sel,d,lang='vmd'){
    const tk=this._tkey(sys,sel,lang),topo=this.topos.get(tk); if(!topo||this.busy.has(tk)) return 0;
    const want=[]; const seen=new Set();
    for(const t of times){ const idx=frameIndex(sys,t); if(idx==null||seen.has(idx)) continue; seen.add(idx); const k=this._key(sys,idx,sel,d,lang);
      if(!this.cache.has(k)&&!this.inflight.has(k)) want.push({t:Number(sys.t0)+idx*Number(sys.dt),idx,k}); }
    if(!want.length) return 0;
    this.busy.add(tk); this.stats.batch++;
    const waiters=new Map(),promise=(async()=>{
      const res=await api('/api/somato/frames/'+sys.id,{times:want.map(w=>w.t),selection:sel,language:lang,...d,topology_id:topo.id},{raw:true,signal:this.ctrl.signal});
      const parts=splitBatch(await res.arrayBuffer());
      for(const [i,part] of parts.entries()){ const full=this._accept(sys,sel,lang,part.buffer); if(full){ this._put(want[i].k,full); this.stats.prefetched++; } }
    })();
    for(const w of want){ const p=promise.then(()=>this.cache.get(w.k)||null); waiters.set(w.k,p); this.inflight.set(w.k,p); p.finally(()=>{ if(this.inflight.get(w.k)===p) this.inflight.delete(w.k); }).catch(()=>{}); }
    try{ await promise; return want.length; }catch(e){ if(e?.name!=='AbortError') this.stats.errors++; return 0; }
    finally{ this.busy.delete(tk); }
  }
  /** look-ahead while playing: the next few frames (stride and loop aware) of every System, one batch per System */
  ahead(time,sel,d,lang='vmd'){
    const ctrl=this.ctrl,t=ctrl.timeline; if(!ctrl.playing||!t?.available) return;
    const stride=Math.max(1,Number(ctrl.s.ui?.timeline?.stride)||1),loop=ctrl.s.ui?.timeline?.loop!==false,times=[]; let v=time;
    for(let j=0;j<this.aheadCount;j++){ v+=t.step*stride; if(v>t.end+1e-9){ if(!loop) break; v=t.start+((v-t.start)%(t.end-t.start+t.step)); } times.push(v); }
    if(!times.length) return;
    for(const sys of ctrl.systems) this.batch(sys,times,sel,d,lang).catch(()=>{});
  }
}
