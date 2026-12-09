/* ShowGN Web r6.2: the native Analysis dock is the only analysis UI. Its Compute button reaches the replay layer (demo_fetch.js), which asks this module for results that must be
   (a) per UNIQUE SEQUENCE (401), not per structure model (1,203), and (b) honest about how they were obtained (browser computation vs precomputed).
   Nothing here runs unless a Compute request arrives. */
(()=>{'use strict';
const C=()=>window.IKKI?.controller,AN=()=>window.ADK_ANALYSIS,URLB=p=>new URL(p,document.baseURI).href;
const AA='ACDEFGHIKLMNPQRSTVWY',LOG20=Math.log2(20);
class NA extends Error{constructor(m){super(m);this.na=true}}
/* ---- scope: native model ids -> unique sequences (+ one representative model per sequence) ---- */
function scope(ids){const c=C(),m=new Map(),excluded=[];for(const id of ids){const r=c.byId.get(id),sid=r&&AN().sidOfName(r.name);if(!sid||(window.DEMO_R7?.on()&&!DEMO_R7.seqOn(sid))){excluded.push(id);continue}if(!m.has(sid))m.set(sid,{rep:id,models:[]});m.get(sid).models.push(id)}
  return {sids:[...m.keys()],repIds:[...m.values()].map(v=>v.rep),bySid:m,excluded,sequenceCount:m.size,modelCount:ids.length-excluded.length}}
const gzTsv=async rel=>{const r=await fetch(URLB(rel));if(!r.ok)throw new Error('HTTP '+r.status+' '+rel);const t=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text(),L=t.split('\n').filter(Boolean),h=L[0].split('\t');return L.slice(1).map(l=>{const f=l.split('\t'),o={};h.forEach((k,i)=>o[k]=f[i]);return o})};
let COORD=null;const coords=async()=>{await AN().ready();if(COORD)return COORD;const m=AN().data().man,rows=await gzTsv('data/bundle/'+m.assets.coordinates);return COORD=new Map(rows.map(r=>[r.sequence_id,r]))};
const mk=(r,extra)=>({...r,unit:'unique-sequence',...extra});
/* ---- ensemble120/analyze ---- */
async function ensemble(body){unlock();const kind=String(body?.kind||''),o=body?.options||{},ids=(body?.ids||[]).map(String);
  if(kind==='logo'){const al=o.alignment||'view',bg=o.background||'uniform';
    if(al!=='view')throw new NA('Sequence logo: only "Sequence View alignment" is available in the web demo (all 401 sequences are one 214-residue alignment). Not available: alignment='+al);
    if(bg!=='uniform')throw new NA('Sequence logo: only the uniform background is available in the web demo. Not available: background='+bg);
    await AN().ready();const sc=scope(ids);if(sc.sequenceCount<1)throw new NA('Sequence logo: no sequence in scope');
    const t0=performance.now(),L=214,g=await AN().logo({sids:sc.sids,start:1,end:L,smallSample:true}),cols=[];
    for(let p=0;p<L;p++){const f=[];let tot=g.counted[p];for(let a=0;a<20;a++){const fr=g.freq[p*20+a];if(fr>0)f.push({aa:AA[a],count:Math.round(fr*tot),height:fr*g.ic[p]})}f.sort((x,y)=>x.height-y.height);const top=[...f].sort((x,y)=>y.count-x.count)[0];
      cols.push({position:p+1,letters:f,stack_bits:g.ic[p],n_valid:tot,width_fraction:tot/sc.sequenceCount,ci95_low_bits:null,ci95_high_bits:null,consensus:top?top.aa:'-'})}
    return {columns:cols,ids:sc.repIds,scope_ids:sc.repIds,count:sc.sequenceCount,kind:'logo',mode:'showgun.sequence',id:'r62logo'+Date.now().toString(36),
      parameters:{alignment:'view',background:'uniform',prior_weight:null,small_sample:true,engine:'Browser computation (web worker) from '+sc.sequenceCount+' unique sequences; IC = log2(20) - (H + Miller-Madow-type correction); uniform background; gaps excluded',unit:'unique-sequence',unique_sequences:sc.sequenceCount,models_in_scope:sc.modelCount,aligned_length:L,execution:'browser-compute',ms:Math.round(performance.now()-t0)}}}
  if(kind==='clans'&&o.similarity==='mmseqs'){await AN().ready();const sc=scope(ids),cd=await coords();if(sc.sequenceCount<2)throw new NA('CLANS needs at least 2 unique sequences');
    const values={},nodes=[],coordinates=[],dd=AN().data();let miss=0;for(const [sid,v] of sc.bySid){const r=cd.get(sid);if(!r){miss++;continue}const gi=['WT','G01','G02','G03','G04'].indexOf(((dd.group.get(sid)||[])[0]||{}).group);values[v.rep]={sequence_cluster:gi<0?5:gi,sequence_cluster_size:sc.sequenceCount,seq_x:+r.clans_x,seq_y:+r.clans_y,seq_z:0};nodes.push({id:v.rep,name:C().byId.get(v.rep).name,population:((dd.group.get(sid)||[])[0]||{}).group||'?',population_role:'query'});coordinates.push([+r.clans_x,+r.clans_y])}
    if(miss)throw new Error('missing precomputed CLANS-style coordinates for '+miss+' sequences');
    return {values,nodes,coordinates,edges:[],clusters:[0,1,2,3,4,5].map(g=>({cluster:g,size:nodes.filter(n=>(values[n.id]||{}).sequence_cluster===g).length,representative_id:(nodes.find(n=>(values[n.id]||{}).sequence_cluster===g)||{}).id})).filter(c=>c.size>0),warnings:['Colours/cluster numbers = design group (0 WT, 1 G01, 2 G02, 3 G03, 4 G04), not sequence-similarity clusters.','CLANS-style layout from precomputed MMseqs2 E-values; edges are not stored in the web demo; not the original CLANS program.'],diagnostics126:{components:null,isolated_nodes:null,largest_component:null,edges:0},ids:sc.repIds,scope_ids:sc.repIds,count:sc.sequenceCount,kind:'clans',mode:'showgun.sequence',id:'r62clans'+Date.now().toString(36),
      parameters:{similarity:'mmseqs',dimensions:2,cutoff:null,rounds:2000,seed:42,method:'CLANS-style (MMseqs2)',execution:'precomputed-replay',unit:'unique-sequence',unique_sequences:sc.sequenceCount,models_in_scope:sc.modelCount,layout:'subset of the precomputed layout (not recomputed)',all_vs_all:'MMseqs2 E-values, pairs below the 50th percentile of -log10 E dropped',iterations:2000,repulsion:3,seed:42,note:'Not the original CLANS program. Models of one sequence share one position; one representative model is plotted per sequence.'}}}
  return null}
/* ---- sequence-space140/analyze (ESM-PCA / tSNE / UMAP) ---- */
async function space(body){unlock();const o=body?.options||{},ids=(body?.ids||[]).map(String),method=String(o.method||'pca');await AN().ready();const sc=scope(ids);
  if(sc.sequenceCount<3)throw new NA('Choose at least 3 unique sequences; the current Source / Group filter leaves '+sc.sequenceCount);
  const cd=await coords(),dd=AN().data(),ref=[...sc.bySid.keys()].find(s=>(dd.group.get(s)||[]).some(d=>d.group==='WT'))||sc.sids[0];
  let pc=null;if(method==='pca')pc=await AN().pca({sids:sc.sids,k:3});const EM=await AN().embeddings(),dim=EM.meta.dim,ev=s=>EM.data.subarray(EM.row.get(s)*dim,(EM.row.get(s)+1)*dim),er=ev(ref),nr=Math.hypot(...er),cosr=s=>{const a=ev(s);let d=0,n=0;for(let j=0;j<dim;j++){d+=a[j]*er[j];n+=a[j]*a[j]}return d/(Math.sqrt(n)*nr)};
  const recs=sc.sids.map((sid,i)=>{const d0=(dd.group.get(sid)||[])[0]||{},sc0=dd.scores.get(sid)||{},c=cd.get(sid)||{};const r={id:sc.bySid.get(sid).rep,name:sid,source:d0.source||'design',group:d0.group||'?',length:214,esm_similarity_reference:cosr(sid),identity_reference:+sc0.wt_identity,pca_x:NaN,pca_y:NaN,tsne_x:+c.tsne1,tsne_y:+c.tsne2,umap_x:+c.umap1,umap_y:+c.umap2};
    if(pc){const j=pc.sids.indexOf(sid);r.pca_x=pc.scores[j*pc.k];r.pca_y=pc.scores[j*pc.k+1]}else{r.pca_x=+c.pca1;r.pca_y=+c.pca2}return r});
  const exec=method==='pca'?'browser-compute':'precomputed-replay';
  return {records:recs,reference:sc.bySid.get(ref).rep,count:sc.sequenceCount,id:'r62esm'+method+Date.now().toString(36),
    parameters:{model_name:'ESM2 650M (precomputed mean embeddings)',method,execution:exec,unit:'unique-sequence',unique_sequences:sc.sequenceCount,models_in_scope:sc.modelCount,
      note:method==='pca'?'PCA computed in the browser from precomputed ESM2 embeddings (no ESM inference).':'Precomputed '+method.toUpperCase()+' coordinates (cluster) for the selected unique sequences; the projection was not recomputed for this subset.',evr:pc?Array.from(pc.evr):null}}}

/* ---- left Analysis pane: show only what the web demo can really do ---- */
const note=(id,after,html)=>{let n=document.getElementById(id);if(!n){n=document.createElement('div');n.id=id;n.className='demo-r62-note';after.insertAdjacentElement('afterend',n)}n.innerHTML=html};
function adaptPane(){const r=document.getElementById('clansSimilarity120');if(r&&!r.dataset.r62){r.dataset.r62='1';const set=(v,t,dis)=>{const o=[...r.options].find(x=>x.value===v);if(o){o.textContent=t;o.disabled=!!dis}};
    if(![...r.options].some(x=>x.value==='mmseqs')){const o=document.createElement('option');o.value='mmseqs';r.insertBefore(o,r.firstChild)}
    set('mmseqs','CLANS-style (MMseqs2) - precomputed, 401 unique sequences');set('kmer','Fast k-mer graph - precomputed legacy, 1,203 models (all loaded only)');set('blast','BLAST+ - not available in the web demo',true);set('tsv','Imported pairwise similarity - not available in the web demo',true);r.value='mmseqs';
    const upd=()=>{const mm=r.value==='mmseqs',lock=['clansResidues136','clansCutoff120','clansDimensions120','clansRounds120','clansSeed120','clansPairsButton120'];for(const i of lock){const e=document.getElementById(i);if(e)e.disabled=true}
      note('r62ClansMode',r,mm?'<b>Precomputed result</b> - CLANS-style layout (MMseqs2 all-vs-all, 2000 iterations, seed 42), not the original CLANS program. Parameters are fixed; Picked/Filtered scopes show a <i>subset of the precomputed layout</i> (not recomputed).':'<b>Precomputed legacy result</b> - k-mer graph on all 1,203 structure models (cutoff 1e-10, 300 rounds, seed 1, 2D). Models of one sequence are counted separately. Only the recorded settings are available.')};
    r.addEventListener('change',upd);upd()}
  const al=document.getElementById('logoAlignment120'),bg=document.getElementById('logoBackground120');
  if(al&&!al.dataset.r62){al.dataset.r62='1';for(const o of al.options)if(o.value!=='view'){o.disabled=true;o.textContent+=' - not available in the web demo'}al.value='view';for(const o of bg.options)if(o.value!=='uniform'){o.disabled=true;o.textContent+=' - not available in the web demo'}bg.value='uniform';for(const i of ['logoPrior120'])document.getElementById(i)&&(document.getElementById(i).disabled=true);
    note('r62LogoMode',bg,'<b>Browser computation</b> from the unique sequences in scope (a sequence with 3 structures is counted once; 401 for All loaded).')}
  const em=document.getElementById('esmModel140');if(em&&!em.dataset.r62){em.dataset.r62='1';for(const o of em.options)if(o.value!=='esm2'){o.disabled=true;o.textContent+=' - not available in the web demo'}for(const i of ['esmPooling140','esmDevice140','esmMetric140','esmLong140','esmPerp140','esmNeighbors140','esmMinDist140','esmSeed140','esmCustom140','esmInstall140','esmCheck140'])document.getElementById(i)&&(document.getElementById(i).disabled=true);
    note('r62EsmMode',em.closest('label')||em,'<b>ESM-PCA</b>: PCA computed in the browser from precomputed ESM2 embeddings (no ESM inference). <b>ESM-tSNE / ESM-UMAP</b>: precomputed coordinates (fixed parameters), subset shown for the selected sequences, not recomputed.')}}
function adaptCounts(){const c=C();if(!c||!AN()?.data?.())return;const n=document.getElementById('suiteCount120');if(n){try{const sc=scope(c.targetIds?.(c.s.sequenceAnalysisScope111||c.s.scope||'all')||c.rows.map(r=>r.id));n.textContent=sc.sequenceCount.toLocaleString();const sm=n.parentElement.querySelector('small');if(sm)sm.textContent='unique sequences in scope ('+sc.modelCount.toLocaleString()+' models)'+(sc.sequenceCount<401?' · subset of the precomputed layout (coordinates not recomputed)':'')}catch(e){}}
  for(const b of document.querySelectorAll('button')){if(/^Export picked FASTA \+ metadata$/.test(b.textContent.trim())&&!b.hidden){b.hidden=true;b.title='Use Export FASTA/CSV... in the Main toolbar'}}
  for(const id of ['suiteJson120','suiteFigure120']){const b=document.getElementById(id);if(b){const has=!!c.s&&!!(c.suite120?.result||document.querySelector('#landscape120 canvas')&&document.getElementById('clansEmpty120')?.hidden);b.disabled=!has;b.title=has?'Export the displayed analysis result':'No analysis result: press Compute first'}}}

/* ---- explicit compute state: IDLE -> RUNNING -> COMPLETED -> STALE (a changed setting never silently relabels an old result) ---- */
const LAST={},LOG=[];let lockState=null;
function unlock(){if(!lockState)return;clearTimeout(lockState.t);for(const e of lockState.restore)delete e.value;lockState.c.targetIds=lockState.orig;lockState=null}
function lock(){unlock();const c=C();if(!c)return;const restore=[];for(const id of ['suiteScope120','suiteChain120','clansSimilarity120','clansResidues136','clansCutoff120','clansDimensions120','clansEdges120','clansRounds120','clansSeed120','logoAlignment120','logoBackground120','logoPrior120','logoFrom120','logoTo120']){const e=document.getElementById(id);if(!e)continue;const v=e.value;Object.defineProperty(e,'value',{configurable:true,get:()=>v,set:()=>{}});restore.push(e)}
  const cache={};for(const sc of ['all','filtered','picked'])try{cache[sc]=c.targetIds(sc)}catch(e){}const orig=c.targetIds,cur=String(c.s.sequenceAnalysisScope111||c.s.scope||'all');c.targetIds=(s=cur,...r)=>cache[s]||orig.call(c,s,...r);lockState={restore,orig,c,t:setTimeout(unlock,5000)}}window.DEMO_R62_LOG=LOG;
const kindNow=()=>document.getElementById('sequenceComputeKind126')?.value||'clans';
function cfg(){const c=C(),k=kindNow(),ids=['seqScope','suiteScope120','suiteChain120'],pre={clans:['clansSimilarity120','clansResidues136','clansCutoff120','clansDimensions120','clansEdges120','clansRounds120','clansSeed120'],logo:['logoAlignment120','logoBackground120','logoPrior120','logoFrom120','logoTo120'],esm_pca:['esmModel140','esmColor140','esmReference140'],esm_tsne:['esmModel140','esmColor140','esmReference140'],esm_umap:['esmModel140','esmColor140','esmReference140']}[k]||[];
  const v=[k,...ids.concat(pre).map(i=>i+'='+(document.getElementById(i)?.value??''))];if(document.getElementById('suiteScope120')?.value==='picked'||document.getElementById('seqScope')?.value==='picked')v.push([...c.selected].sort().join(','));return v.join('|')}
document.addEventListener('click',e=>{const b=e.target.closest?.('#computeSequence126');if(!b)return;const k=kindNow();if(k==='consensus_diff')return;lock();LAST[k]={cfg:cfg(),t:Date.now(),status:'RUNNING'};LOG.push({t:Date.now(),ev:'compute',kind:k,cfg:LAST[k].cfg});const me=LAST[k],c0=me.cfg;setTimeout(()=>{if(LAST[k]===me&&cfg()!==c0&&me.cfg===c0&&kindNow()===k)me.cfg=cfg()},1800)},true);
function staleBanner(){const c=C();if(!c)return;let n=document.getElementById('r62Stale');const k=kindNow(),L=LAST[k],stale=!!L&&L.cfg!==cfg()&&k!=='consensus_diff';
  if(!n){const tabs=document.querySelector('.analysis-dock121 .sequence-analysis-tabs121');if(!tabs)return;n=document.createElement('div');n.id='r62Stale';n.className='demo-r62-stale';n.hidden=true;n.textContent='Settings changed. The result below was computed with the previous settings. Press Compute to update it.';tabs.insertAdjacentElement('afterend',n)}
  n.hidden=!stale;n.dataset.state=stale?'STALE':(L?'COMPLETED':'IDLE');
  let t=document.getElementById('r62Target');if(!t){const b=document.getElementById('computeSequence126');if(!b)return;t=document.createElement('div');t.id='r62Target';t.className='demo-r62-note';b.insertAdjacentElement('afterend',t)}
  t.textContent='Analysis target: '+(window.__r62tgt||'Dock')}
document.addEventListener('pointerdown',e=>{const x=e.target;window.__r62tgt=x.closest?.('#analysisView141')?'Main':x.closest?.('.analysis-dock121,.sidebar')?'Dock':(window.__r62tgt||'Dock')},true);
setInterval(()=>{adaptPane();adaptCounts();staleBanner()},800);

/* ---- structure analyses (unit = structure model) ---- */
function structId(modelId){const r=C().byId.get(modelId),n=r?.name||'',sid=AN().sidOfName(n),cond=n.slice(21)||'O',s=AN().data().bySeqCond.get(sid+'_'+cond);return s?.structure_id}
function kmeans(P,n,d,k){const dist=(a,b)=>{let s=0;for(let j=0;j<d;j++)s+=(P[a*d+j]-P[b*d+j])**2;return s};const c=[0];while(c.length<k){let best=-1,bd=-1;for(let i=0;i<n;i++){const m=Math.min(...c.map(x=>dist(i,x)));if(m>bd){bd=m;best=i}}c.push(best)}
  let cen=c.map(i=>Array.from({length:d},(_,j)=>P[i*d+j])),lab=new Array(n).fill(0);for(let it=0;it<100;it++){let ch=false;for(let i=0;i<n;i++){let b=0,bd=Infinity;cen.forEach((ce,q)=>{let s=0;for(let j=0;j<d;j++)s+=(P[i*d+j]-ce[j])**2;if(s<bd){bd=s;b=q}});if(lab[i]!==b){lab[i]=b;ch=true}}if(!ch)break;cen=cen.map((ce,q)=>{const m=Array(d).fill(0);let cnt=0;for(let i=0;i<n;i++)if(lab[i]===q){cnt++;for(let j=0;j<d;j++)m[j]+=P[i*d+j]}return cnt?m.map(x=>x/cnt):ce})}return lab}
async function compute(kind,body,rec){const ids=(body?.ids||[]).map(String).filter(i=>!window.DEMO_R7?.on()||DEMO_R7.modelOn(i)),ref=String(body?.reference||'');
  if(ref!==String(rec.reference))throw new NA(kind.toUpperCase()+' to this reference is not available in the web demo (precomputed reference: the first model in the list).');
  const by=new Map(rec.records.map(r=>[String(r.id),r])),sub=ids.map(i=>by.get(i)).filter(Boolean);if(!sub.length)throw new NA('No recorded structure in this scope');
  const out={...rec,records:sub.map(r=>({...r})),excluded:[],id:'r62'+kind+Date.now().toString(36)};
  out.execution=kind==='rmsd'?'precomputed-replay (exact per-model values for the models in scope)':'browser-compute';out.unit='structure-model';out.models_in_scope=sub.length;
  if(kind==='rmsd')return out;
  if(sub.length>200)throw new NA('Structure PCA on more than 200 models is not available in the web demo (the full recorded set is available with Scope = All loaded).');
  await AN().ready();const sid=sub.map(r=>structId(r.id));if(sid.some(x=>!x))throw new Error('structure id not found');const K=8,o=await AN().structPca({ids:sid,reference:structId(ref),fit:'ALL',k:K}),k=o.k||K;
  const kk=Math.max(1,Math.min(+body?.k||3,sub.length));const lab=kmeans(o.scores,sub.length,k,kk);
  out.records.forEach((r,i)=>{r.pc=Array.from({length:K},(_,j)=>j<k?o.scores[i*k+j]:0);r.cluster=lab[i]});out.explained_variance_ratio=Array.from({length:K},(_,j)=>j<k?o.evr[j]:0);out.n_components=K;out.k=kk;out.algorithm='PCA recomputed in the browser on '+sub.length+' selected models (CA, all residues superposed on the reference)';out.timings126={seconds:0};return out}
window.DEMO_R62={scope,ensemble,space,compute,NA,release:unlock};
})();
