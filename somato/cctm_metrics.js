// r9 S08/S09/S10: the recorded CCTM time-series CSVs (6 main metrics, 100 displayed frames and the full 20k-frame trajectory) as ordinary Analysis kinds.
// Replaces the CCTM-only dialog of adk_ui.js. Time axis: records carry time_ps on the TRAJECTORY (stored) axis plus source_time_ps; the offset between the two is
// measured from the 100-frame CSV (out_index -> source time) and verified constant, never hard-coded.
const METRICS=[['rg_A','Radius of gyration (A)'],['ca_rmsd_A','CA RMSD to trajectory frame 0, residues 7-36, assembly fit (A)'],['tilt_mean_deg','Mean helix tilt to membrane normal (deg)'],['n_hbond_inter','Inter-peptide N/O contacts < 3.5 A (distance-only proxy)'],['max_cluster','Largest peptide cluster (count)'],['min_pair_dist_A','Closest inter-peptide N/O distance (A)']];
const TAG={};   // system id -> 'pent'|'hept'  (resolved from the recorded extract info, see tagOf)
const parse=t=>{const L=t.trim().split('\n'),h=L[0].split(',');return L.slice(1).map(l=>{const f=l.split(',');return Object.fromEntries(h.map((k,j)=>[k,Number(f[j])]))})};
const gz=async u=>new Response((await fetch(new URL(u,document.baseURI))).body.pipeThrough(new DecompressionStream('gzip'))).text();
const txt=async u=>{const r=await fetch(new URL(u,document.baseURI));if(!r.ok)throw Error('Missing '+u);return r.text()};
function tagOf(sys){const n=(sys.name||'').toLowerCase();return n.includes('pentamer')?'pent':n.includes('heptamer')?'hept':null}
export const cctmMetrics143={METRICS,tagOf};
/** frame map of one System: [{out_index, source_frame, stored_time_ps, source_time_ps}] + constant offset (source - stored) */
export async function frameMap(sys){
 const tag=tagOf(sys);if(!tag)throw Error('No recorded CSV for '+sys.name);
 const rows=parse(await txt('data/cctm/'+tag+'_timeseries_100frames.csv')),dt=Number(sys.dt)*(Number(sys.stride)||1),t0=Number(sys.t0)||0;
 const map=rows.map(r=>({out_index:r.out_index,source_frame:r.frame,stored_time_ps:t0+r.out_index*dt,source_time_ps:r.time_ns*1000,row:r}));
 const offs=map.map(m=>m.source_time_ps-m.stored_time_ps),off=offs.reduce((a,b)=>a+b,0)/offs.length;
 return {tag,map,offset_ps:off,offset_constant:offs.every(o=>Math.abs(o-off)<1e-3)};
}
export function installCctmMetrics(ctrl){
 installSegments(ctrl);
 const root=ctrl.root,kind=root.querySelector('#somaAnalysisKind'),btn=root.querySelector('#runSomaAnalysis');if(!kind||!btn||kind.querySelector('optgroup[data-cctm143]'))return;
 const g=document.createElement('optgroup');g.dataset.cctm143='';g.label='Trajectory metrics (precomputed)';
 for(const [k,l] of METRICS){for(const [res,rl] of [['100','100 displayed frames'],['full','full trajectory']]){const o=document.createElement('option');o.value='cctm:'+res+':'+k;o.textContent=l+' - '+rl;g.append(o);}}
 kind.append(g);
 btn.addEventListener('click',async e=>{
  if(!String(kind.value).startsWith('cctm:'))return;e.stopImmediatePropagation();e.preventDefault();
  const [,res,key]=kind.value.split(':'),label=METRICS.find(m=>m[0]===key)[1],input=root.querySelector('#somaAnalysisTitle143');
  btn.disabled=true;try{
   const title=(input?.value||'').trim()||(label+' ('+(res==='full'?'full trajectory':'100 frames')+') #'+((ctrl.s.analysisHistory?.length||0)+1));if(input&&!input.value.trim())input.value=title;
   const records=[],windows=[],systems=[];
   for(const [index,sys] of ctrl.systems.entries()){
    const fm=await frameMap(sys);if(!fm.offset_constant)throw Error('Source/stored time offset is not constant for '+sys.name+'; refusing to align the time axes');
    let rows;
    if(res==='full'){rows=parse(await gz('data/cctm/'+fm.tag+'_timeseries_all20000.csv.gz')).map(r=>({frame:r.frame,source_time_ps:r.time_ns*1000,time_ps:r.time_ns*1000-fm.offset_ps,v:r[key]}));}
    else rows=fm.map.map(m=>({frame:m.source_frame,out_index:m.out_index,source_frame:m.source_frame,source_time_ps:m.source_time_ps,time_ps:m.stored_time_ps,v:m.row[key]}));
    for(const r of rows){const {v,source_time_ps,source_frame,out_index,...rest}=r;records.push({...rest,time:rest.time_ps,[key]:Number.isFinite(v)?v:null,id:sys.id+':'+(out_index??r.frame),system:sys.id,system_name:sys.name,system_index136:index,source:{time_ps:source_time_ps,frame:source_frame??r.frame,out_index:out_index??null}});}
    const t=rows.map(r=>r.time_ps);const dtp=t.length>1?(Math.max(...t)-Math.min(...t))/(t.length-1):0;windows.push({system:sys.id,system_name:sys.name,start_ps:Math.min(...t),end_ps:Math.max(...t),stride:1,effective_dt_ps:dtp,n_frames_used:rows.length,resolution:res==='full'?'full trajectory (source CSV)':'100 displayed frames',time_axis:'stored trajectory time = source time - '+fm.offset_ps+' ps',source_offset_ps:fm.offset_ps});
    systems.push({id:sys.id,name:sys.name,color:ctrl.s.systemColors?.[sys.id]||['#5ed6c5','#e7ad6a','#94a8ff','#f28bb4'][index%4]});
   }
   const combined=await fetch('/api/analysis143/combine',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'cctm_metric',analysis_title:title,records,systems,windows})}).then(r=>r.json());
   combined.metric=key;combined.metric_label=label;combined.provenance='Precomputed from the recorded MD trajectory CSV; not recomputed in the browser';
   ctrl.showAnalysis(combined,true);ctrl.changed();
   setTimeout(()=>{const bs=[...root.querySelectorAll('button')].filter(b=>b.offsetParent&&['time',key].includes(b.textContent.trim()));const tm=bs.find(b=>b.textContent.trim()==='time'),mt=bs.find(b=>b.textContent.trim()===key);if(tm&&!tm.classList.contains('active'))tm.click();if(mt&&!mt.classList.contains('active'))mt.click()},200);   // two measures selected = time (x) vs metric (y) scatter; one measure would draw a 1-D distribution
  }catch(err){ctrl.notify?.(err.message)||console.error(err);throw err}finally{btn.disabled=false}
 },true);
}

/** Segment IDs (PROA..) come from the recorded extract info (the packets only carry chain letters); used only when their count equals the chain count. */
function installSegments(ctrl){
 ctrl.segids??={};
 const load=async()=>{for(const sys of ctrl.systems){const tag=tagOf(sys);if(!tag||ctrl.segids[sys.id])continue;try{const d=JSON.parse(await txt('data/cctm/'+tag+'_extract_info.json'));if(Array.isArray(d.segids))ctrl.segids[sys.id]=d.segids;}catch{}}};
 ctrl.segmentsReady=load().then(()=>{try{ctrl.sequenceFor?.(ctrl.s.focus)}catch{}});
 const pending=new Set();
 window.SEGLABEL=(host,chain,i)=>{const row=host.closest('[data-system-id],[data-system-id137]'),id=row?.dataset.systemId||row?.dataset.systemId137,sys=ctrl.systems.find(s=>s.id===id);if(!sys)return null;
  if(!ctrl.segids[id]){if(!pending.has(id)){pending.add(id);load().then(()=>{try{ctrl.sequenceFor?.(ctrl.s.focus)}catch{}});}return null;}
  const seg=ctrl.segids[id][i],n=ctrl.sequenceData?.get(id)?.meta?.residue_table?.filter(r=>r.protein).reduce((s,r,k,a)=>s+(k===0||r.chain!==a[k-1].chain?1:0),0);return seg&&n===ctrl.segids[id].length?seg+' (Chain '+chain+')':null;};
}
