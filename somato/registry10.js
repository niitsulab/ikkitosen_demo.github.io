// R10 S10-07: Analysis Registry. The ~60 recorded SomaTO analysis conditions (public manifest notes.somato_analyze2) are listed per metric; nothing is computed
// here and every result is labelled as precomputed. A condition that was never recorded opens the shared "Not available in the web demo" popup.
import {frameMap} from './cctm_metrics.js';
const KINDS={rmsd:'RMSD (Å)',rmsf:'RMSF (Å)',hbond:'Hydrogen bonds (count)',distance:'Distance (Å)',pore:'Pore radius profile (Å)'};
const unavailable=(f,r)=>{try{window.DEMO_R5?.unavailable?.(f,r)}catch(e){console.warn(e)}};
const RF=(...a)=>(window.DEMO_REAL_FETCH||fetch)(...a);
const gz=async u=>JSON.parse(await new Response((await RF(new URL(u,document.baseURI))).body.pipeThrough(new DecompressionStream('gzip'))).text());
let MANI=null;const mani=async()=>MANI??=await (await RF(new URL('data/api/manifest.json',document.baseURI),{cache:'no-store'})).json();
const short=n=>String(n||'').replace(/^CCTM /,'').replace(/ \(.*\)$/,'');
export function installRegistry10(ctrl){
 const graph=ctrl.root.querySelector('.soma-analysis');if(!graph||ctrl.root.querySelector('#somaRegistry10'))return;
 const box=document.createElement('div');box.id='somaRegistry10';box.className='soma-registry10';
 box.innerHTML='<b>Analysis registry</b> <select data-r="metric" aria-label="Metric"></select> <select data-r="cond" aria-label="Condition"></select> <button type="button" data-r="show">Show</button> <span data-r="info" class="muted"></span>';
 graph.parentElement.insertBefore(box,graph.parentElement.firstChild);
 const q=k=>box.querySelector('[data-r='+k+']');let conds=[];
 const fill=async()=>{const m=await mani();conds=(m.notes.somato_analyze2||[]);const kinds=Object.keys(KINDS);q('metric').innerHTML=kinds.map(k=>'<option value="'+k+'">'+KINDS[k]+' - '+conds.filter(c=>c.kind===k).length+' recorded</option>').join('');paintConds();};
 const paintConds=()=>{const k=q('metric').value,list=conds.filter(c=>c.kind===k);const have=new Set(list.map(c=>c.sid));
  q('cond').innerHTML=list.map((c,i)=>'<option value="'+conds.indexOf(c)+'">'+short(c.name)+' | '+(c.body.selection_text||'-')+(c.body.fit_selection&&k==='rmsf'?' | fit '+c.body.fit_selection:'')+(c.body.group_a?' | '+c.body.group_a+' vs '+c.body.group_b:'')+' | stride '+(c.body.stride||1)+'</option>').join('')+ctrl.systems.filter(s=>!have.has(s.id)).map(s=>'<option value="x:'+s.id+'">'+short(s.name)+' - not recorded</option>').join('');info();};
 const info=()=>{const v=q('cond').value;q('info').textContent=v.startsWith('x:')?'':'Precomputed from the recorded MD trajectory (not computed in the browser).';};
 q('metric').addEventListener('change',paintConds);q('cond').addEventListener('change',info);
 q('show').addEventListener('click',async()=>{
  const v=q('cond').value;if(!v)return;const k=q('metric').value;
  if(v.startsWith('x:')){const s=ctrl.systems.find(x=>x.id===v.slice(2));unavailable(KINDS[k]+' for '+short(s?.name),'This condition was not recorded for this System in the demo data set (the demo replays precomputed results only; it cannot compute a new one). Choose one of the recorded conditions listed in the Condition menu.');return}
  const c=conds[+v],m=await mani(),f=m.jobs[c.key];
  if(!f){unavailable(KINDS[k],'The recorded result file for this condition is missing from the data set.');return}
  const job=await gz('data/api/'+String(f).replace(/^data\/api\//,''));const sys=ctrl.systems.find(s=>s.id===c.sid);
  const old=job.result.system||job.result.window?.system,fix=x=>JSON.parse(JSON.stringify(x).split(old).join(c.sid));const res={...fix(job.result),id:(job.id||c.key)+'@'+c.sid,precomputed:true,provenance:'Precomputed from the recorded MD trajectory; not recomputed in the browser',registry:{kind:c.kind,body:c.body,key:c.key}};
  ctrl.showAnalysis(res,true);ctrl.changed?.();
  let off='';try{const fm=sys&&await frameMap(sys);if(fm)off=' | source MD time = stored time + '+(fm.offset_ps/1000).toFixed(2)+' ns (source frame '+fm.map[0].source_frame+' = stored frame 0)'}catch{}
  const w=res.window||{};q('info').textContent='Precomputed | '+(w.label||'')+off;
 });
 fill();
 return ctrl;
}
