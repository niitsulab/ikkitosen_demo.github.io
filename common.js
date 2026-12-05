import {net} from './core/net.js';
import {decode,buildMesh} from './geometry.js';
import {notify,legacyToast} from './core/notify.js';   // E1: the old toast / listen failures go through the new notifications
export const $=id=>document.getElementById(id);
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'N/A';
export let config={};export function setConfig(c){config={...c,token:config.token};}   // the token never comes from /api/config
export const savedText=()=>config.persistent===false?'Saved for this session only (deleted on Quit)':'Saved locally';
export async function bootAuth(){
 const KEY='ikki.k';let m=/[#&]k=([A-Za-z0-9_-]+)/.exec(location.hash);
 if(m){   // one-time code in the fragment: never sent to any server, removed from the address bar immediately
  history.replaceState(null,'',location.pathname+location.search);
  const r=await fetch('/api/auth/exchange',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:m[1]}),cache:'no-store'});
  if(!r.ok)throw new Error('This launch link has expired or was already used. Start IkkiTosen again from the launcher.');
  config.token=(await r.json()).token;try{sessionStorage.setItem(KEY,config.token)}catch(e){}
  return;
 }
 try{config.token=sessionStorage.getItem(KEY)||''}catch(e){config.token=''}
 if(!config.token){   // new tab of the same browser: the HttpOnly cookie proves the session
  const r=await fetch('/api/auth/tab',{method:'POST',headers:{'X-Requested-With':'ikki'},cache:'no-store'});
  if(!r.ok)throw new Error('Not signed in. Open IkkiTosen from the link printed by the launcher.');
  config.token=(await r.json()).token;try{sessionStorage.setItem(KEY,config.token)}catch(e){}
 }
}
export function toast(text){legacyToast(text);}   // E1 adapter: failure wording -> error notification (stays), otherwise info (5 s)
export function status(text){if($('statusText'))$('statusText').textContent=text;}
export async function api(path,body,options={}){const headers={'X-Ikki-Token':config.token||'',...options.headers};let b=body;
 if(body!==undefined && !(body instanceof Blob)&&!(body instanceof ArrayBuffer)){headers['Content-Type']='application/json';b=JSON.stringify(body);}
 const response=await fetch(path,{method:options.method||(body===undefined?'GET':'POST'),headers,body:b,signal:options.signal,keepalive:options.keepalive,cache:'no-store'});
 if(!response.ok){let text;const raw=await response.text().catch(()=>'');try{const err=JSON.parse(raw);text=typeof err.detail==='string'?err.detail:JSON.stringify(err.detail||err)}catch{text=raw}throw Error(text||response.statusText)}   /* E6: the body is read once (the old json()-then-text() threw "Body has already been consumed" and hid the real message) */
 if(options.raw)return response;return response.status===204?null:await response.json();}
export function listen(id,event,fn,signal){const el=typeof id==='string'?$(id):id;if(!el)return;el.addEventListener(event,e=>{try{Promise.resolve(fn(e)).catch(err=>{if(err.name!=='AbortError')notify.error(err.message,{details:err.stack})})}catch(err){notify.error(err.message,{details:err.stack})}},{signal});}
export function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
export function downloadExport(r){const a=document.createElement('a');a.href=`/api/export/${r.id}?suffix=${encodeURIComponent(r.suffix||'.zip')}&filename=${encodeURIComponent(r.filename||'export.zip')}`;a.download=r.filename;a.click();}
export async function runJob(reply,signal,onProgress){for(;;){if(signal?.aborted)throw new DOMException('Aborted','AbortError');const s=await api('/api/jobs/'+reply.id,undefined,{signal});onProgress?.(s);if(s.status==='done')return s.result;if(['error','cancelled'].includes(s.status))throw Error(s.error||s.message);await new Promise(r=>setTimeout(r,net.pollInterval(180)));}}   /* E6: slower on a slow link / hidden tab (core/net.js) */
export function makeJobUI(s){document.dispatchEvent(new CustomEvent('ikki-task-progress126',{detail:s}));$('jobBox')?.classList.add('active');if($('jobProgress'))$('jobProgress').value=s.progress||0;if($('jobMessage'))$('jobMessage').textContent=s.message||s.status;}
// Actual byte/file progress. One upload lane preserves the folder path semantics;
// a single large file reports intermediate progress instead of a static spinner.
export async function uploadFiles(files,signal,onProgress){
 const list=Array.from(files||[]);if(!list.length)throw Error('No files selected.');if(list.length>=16&&list.every(f=>f.size<=24*1024*1024))return uploadBundle126(list,signal,onProgress);
 const batch=await api('/api/load/batch',{}, {signal}),out=new Array(list.length),loaded=new Array(list.length).fill(0),done=new Array(list.length).fill(false);
 const totalBytes=list.reduce((n,f)=>n+f.size,0);let completedFiles=0,lastReport=0,lastFile='',loadedTotal126=0;
 const report=(force=false)=>{const now=performance.now();if(!force&&now-lastReport<100)return;lastReport=now;const d={phase:'upload',totalFiles:list.length,totalBytes,completedFiles,loadedBytes:loadedTotal126,currentFile:lastFile};onProgress?.(d);document.dispatchEvent(new CustomEvent('ikki-load-progress114',{detail:d}));};
 const put=async(i)=>{if(signal?.aborted)throw new DOMException('Aborted','AbortError');const f=list[i],relativePath=f._ikkiRelativePath||f.webkitRelativePath||f.name;lastFile=relativePath;status(`Uploading ${completedFiles+1}/${list.length}: ${relativePath}`);report(true);
  const r=await new Promise((resolve,reject)=>{const xhr=new XMLHttpRequest();let settled=false;const abort=()=>xhr.abort();const finish=(err,value)=>{if(settled)return;settled=true;signal?.removeEventListener('abort',abort);err?reject(err):resolve(value)};
   xhr.upload.onprogress=e=>{{const next=Math.min(f.size,e.loaded);loadedTotal126+=next-loaded[i];loaded[i]=next;}lastFile=relativePath;report(false)};
   xhr.onload=()=>{let value;try{value=JSON.parse(xhr.responseText)}catch{value={detail:xhr.responseText}}if(xhr.status>=200&&xhr.status<300)finish(null,value);else finish(Error(typeof value.detail==='string'?value.detail:JSON.stringify(value.detail||value)))};
   xhr.onerror=()=>finish(Error(`Upload failed: ${relativePath}. Check that the local server is still running.`));xhr.onabort=()=>finish(new DOMException('Aborted','AbortError'));
   xhr.open('PUT',`/api/load/batch/${batch.batch}?path=${encodeURIComponent(relativePath)}`);xhr.setRequestHeader('X-Ikki-Token',config.token||'');signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){finish(new DOMException('Aborted','AbortError'));return}xhr.send(f);
  });
  if(r.bytes!==f.size)throw Error(`Incomplete upload: ${relativePath} (${r.bytes??0} of ${f.size} bytes received). No import was started.`);loadedTotal126+=f.size-loaded[i];loaded[i]=f.size;done[i]=true;completedFiles++;out[i]={...r,name:f.name,relativePath,size:f.size};lastFile=relativePath;report(true);
 };
 // Four concurrent browser uploads materially reduce directory-load latency on localhost
 // while avoiding hundreds of simultaneous file handles for 10k-output runs.
 const concurrency=Math.max(1,Math.min(4,list.length));let cursor=0,failed=null;
 const worker=async()=>{while(true){if(failed)return;const i=cursor++;if(i>=list.length)return;try{await put(i)}catch(e){failed=e;throw e}}};
 try{await Promise.all(Array.from({length:concurrency},worker));}catch(e){throw e}
 report(true);status(`Uploaded ${list.length} file${list.length===1?'':'s'}.`);return {...batch,files:out};
}

export class BinaryCache {constructor(limit=24*1048576){this.limit=limit;this.map=new Map();this.size=0;}get(k){const b=this.map.get(k);if(b){this.map.delete(k);this.map.set(k,b)}return b;}set(k,b){const old=this.map.get(k);if(old)this.size-=old.byteLength;this.map.delete(k);if(b.byteLength>this.limit)return;this.map.set(k,b);this.size+=b.byteLength;while(this.size>this.limit){let id=this.map.keys().next().value;this.size-=this.map.get(id).byteLength;this.map.delete(id);}}clear(){this.map.clear();this.size=0;}}
export class MeshWorker{
 constructor(){this.pending=new Map();this.next=0;this.closed=false;this.ready=false;this.worker=null;this.startup=new Promise(resolve=>{this.resolveStartup=resolve;});this.startTimer=setTimeout(()=>{this.resolveStartup(false)},700);
  try{this.worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});this.worker.onmessage=e=>{const d=e.data;if(d.ready){this.ready=true;clearTimeout(this.startTimer);this.resolveStartup(true);return}const p=this.pending.get(d.id);if(!p)return;this.pending.delete(d.id);clearTimeout(p.timer);d.error?p.reject(Error(d.error)):p.resolve(d.mesh)};this.worker.onerror=e=>{this.ready=false;clearTimeout(this.startTimer);this.resolveStartup(false);for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error(e.message||'Mesh worker failed'))}this.pending.clear()};}catch{this.resolveStartup(false)}
 }
 async build(buffer,options={},transfer=false){if(this.closed)throw new DOMException('Aborted','AbortError');const canWork=this.ready||await this.startup;if(this.closed)throw new DOMException('Aborted','AbortError');if(!canWork){await new Promise(r=>setTimeout(r,0));return buildMesh(decode(buffer),options)}const id=++this.next;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('Geometry worker timed out. Reduce displayed atoms.'))},45000);this.pending.set(id,{resolve,reject,timer});const b=transfer?buffer:buffer.slice(0);this.worker.postMessage({id,buffer:b,options},[b]);});}
 dispose(){this.closed=true;clearTimeout(this.startTimer);this.resolveStartup(false);this.worker?.terminate();for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(new DOMException('Aborted','AbortError'))}this.pending.clear();}
}
export function resizer(handle,panel,onChange,direction=1){let drag;const abort=new AbortController();handle.addEventListener('pointerdown',e=>{drag={y:e.clientY,h:panel.getBoundingClientRect().height};handle.setPointerCapture(e.pointerId)});handle.addEventListener('pointermove',e=>{if(!drag)return;panel.style.height=Math.max(45,Math.min(innerHeight*.65,drag.h+(e.clientY-drag.y)*direction))+'px';window.dispatchEvent(new Event('resize'))});handle.addEventListener('pointerup',()=>{if(drag){drag=null;onChange?.()}});}

async function uploadBundle126(list,signal,onProgress){
 const batch=await api('/api/load/batch',{}, {signal}),groups=[];let group=[],bytes=0;
 for(let i=0;i<list.length;i++){const f=list[i];if(group.length&&(bytes+f.size>32*1024*1024||group.length>=128)){groups.push(group);group=[];bytes=0;}group.push(i);bytes+=f.size;}if(group.length)groups.push(group);
 const totalBytes=list.reduce((n,f)=>n+f.size,0),out=new Array(list.length),counts=new Float64Array(groups.length);let completedFiles=0,last=0,currentFile='',cursor=0,failure=null;
 const report=(force=false)=>{if(!force&&performance.now()-last<100)return;last=performance.now();const d={phase:'upload',totalFiles:list.length,totalBytes,completedFiles,loadedBytes:Math.min(totalBytes,counts.reduce((a,b)=>a+b,0)),currentFile};onProgress?.(d);document.dispatchEvent(new CustomEvent('ikki-load-progress114',{detail:d}));};
 async function send(gi){const g=groups[gi],meta={files:g.map(i=>({path:list[i]._ikkiRelativePath||list[i].webkitRelativePath||list[i].name,size:list[i].size}))};const header=new TextEncoder().encode(JSON.stringify(meta)),prefix=new ArrayBuffer(4);new DataView(prefix).setUint32(0,header.byteLength,true);const blob=new Blob([prefix,header,...g.map(i=>list[i])]);currentFile=meta.files[0].path;report();
  const result=await new Promise((resolve,reject)=>{const xhr=new XMLHttpRequest();let ended=false;const abort=()=>xhr.abort(),finish=(err,value)=>{if(ended)return;ended=true;signal?.removeEventListener('abort',abort);err?reject(err):resolve(value);};xhr.upload.onprogress=e=>{counts[gi]=Math.max(0,Math.min(e.loaded-4-header.length,g.reduce((n,i)=>n+list[i].size,0)));report();};xhr.onload=()=>{let v;try{v=JSON.parse(xhr.responseText)}catch{v={detail:xhr.responseText}}if(xhr.status>=200&&xhr.status<300)finish(null,v);else finish(Error(v.detail||xhr.statusText));};xhr.onerror=()=>finish(Error('Bundle upload failed'));xhr.onabort=()=>finish(new DOMException('Aborted','AbortError'));xhr.open('PUT','/api/load/bundle126/'+batch.batch);xhr.setRequestHeader('X-Ikki-Token',config.token||'');signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){finish(new DOMException('Aborted','AbortError'));return;}xhr.send(blob);});
  if(result.files?.length!==g.length)throw Error('Incomplete upload bundle');for(let j=0;j<g.length;j++){const i=g[j],f=list[i],rr=result.files[j];if(rr.bytes!==f.size)throw Error('Incomplete file upload: '+f.name);out[i]={...rr,name:f.name,size:f.size};}counts[gi]=g.reduce((n,i)=>n+list[i].size,0);completedFiles+=g.length;report();
 }
 const lane=async()=>{for(;;){if(failure)return;const i=cursor++;if(i>=groups.length)return;try{await send(i)}catch(e){failure=e;throw e}}};await Promise.all(Array.from({length:Math.min(list.length<64?1:list.length<512?2:4,groups.length)},lane));report(true);return {...batch,files:out};
}
