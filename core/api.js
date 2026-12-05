// Thin client for the server API.  `api` is the authenticated fetch of common.js (token from the one-time #k= exchange, stage B);
// the typed helpers below are what stage E screens call.  No screens are built here.
import {api as rawApi,uploadFiles,runJob,config} from '../common.js';
export {uploadFiles,runJob,config};
const AUTH=/Authentication|expired|Not signed in|token/i;
/** api() that marks sign-in failures (err.auth = true) so a screen can say "reopen IkkiTosen from the launcher" */
export async function api(path,body,options){
  try{ return await rawApi(path,body,options); }
  catch(e){ if(e&&!e.auth&&AUTH.test(e.message||'')&&/401|403|Authentication|Not signed in|expired/.test(e.message)) e.auth=true; throw e; }
}
const qs=o=>{ const p=new URLSearchParams(); for(const [k,v] of Object.entries(o||{})) if(v!==undefined&&v!==null&&v!=='') p.set(k,Array.isArray(v)?v.join(','):String(v)); const s=p.toString(); return s?'?'+s:''; };
/** job helper: POST that returns {id}, then poll to completion */
export const job=async(path,body,{signal,onProgress}={})=>runJob(await api(path,body,{signal}),signal,onProgress);
export const uiPrefs={get:()=>api('/api/ui-prefs'),put:v=>api('/api/ui-prefs',v,{method:'PUT'})};
export const workspace={keep:(name)=>api('/api/workspace/keep',name?{name}:{}),config:()=>api('/api/config')};
// stage C (import pipeline / metric registry / designs / feedback)
export const adapters={list:()=>api('/api/adapters')};
export const metrics={list:(origin)=>api('/api/metrics'+qs({origin}))};
export const importApi={preview:body=>api('/api/import/preview',body),run:(body,o)=>job('/api/import/run',body,o),startRun:body=>api('/api/import/run',body),
  runs:()=>api('/api/import/runs'),runById:id=>api('/api/import/runs/'+encodeURIComponent(id)),reportCsvUrl:id=>`/api/import/runs/${encodeURIComponent(id)}/report.csv`};
export const designs={list:params=>api('/api/designs'+qs(params)),metrics:id=>api(`/api/designs/${encodeURIComponent(id)}/metrics`),
  /** float32 little-endian series: returns {data:Float32Array, n, t0Ps, dtPs, run} */
  async series(id,name,run){ const r=await api(`/api/designs/${encodeURIComponent(id)}/series/${encodeURIComponent(name)}${qs({run})}`,undefined,{raw:true});
    const buf=await r.arrayBuffer(); return {data:new Float32Array(buf),n:Number(r.headers.get('X-Series-N')),t0Ps:Number(r.headers.get('X-Series-T0-Ps')),dtPs:Number(r.headers.get('X-Series-Dt-Ps')),run:r.headers.get('X-Series-Run')}; }};
export const feedback={preview:body=>api('/api/feedback/preview',body),commit:body=>api('/api/feedback/commit',body)};
export const somatoFromDesigns=body=>api('/api/somato/from-designs',body);
