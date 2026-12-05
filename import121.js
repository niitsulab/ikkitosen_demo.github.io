import {$,api,esc,toast,status,uploadFiles} from './common.js';
const TOOLS={auto:'Auto detect',generic:'Generic / mixed',af3:'AlphaFold 3',boltz2:'Boltz-2',chai1:'Chai-1',rfd3:'RFdiffusion3 / Foundry',rf3:'RoseTTAFold3',boltzgen:'BoltzGen',ligandmpnn:'LigandMPNN',proteinmpnn:'ProteinMPNN',bindcraft:'BindCraft',esm:'ESM / ESM-2',protgpt2:'ProtGPT2',memdlm:'MemDLM',biopipelines:'BioPipelines'};
export function enhanceImport121(ctrl,dataPane){
 const s=ctrl.s;s.importOptions121??={tool:'auto',structures:true,sequences:true,role:'query',af3_samples:'merged',review:true,fast_index:true};
 const box=document.createElement('section');box.className='section load-options121';box.innerHTML=`<h3>Load options</h3><label>Output format<select id="loadTool121">${Object.entries(TOOLS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><label>Population<input id="loadPopulation121" placeholder="Folder / file name by default"></label><div class="two"><label>Role<select id="loadRole121"><option value="query">Query</option><option value="reference">Reference</option></select></label><label>AF3 records<select id="loadSamples121"><option value="merged">Merged design (recommended)</option><option value="top">Top-level model only</option><option value="samples">Seed / sample models</option><option value="all">All structure files</option></select></label></div><div class="two"><label>State<input id="loadState121"></label><label>Generation<input id="loadGeneration121"></label></div><label class="inline"><input id="loadStructures121" type="checkbox"> Structures</label><label class="inline"><input id="loadSequences121" type="checkbox"> Sequences / tables</label><label class="inline"><input id="loadReview121" type="checkbox"> Review detected files before import</label><label class="inline"><input id="fastIndex126" type="checkbox"> Fast index (recommended)</label><small>Sequence and CA coordinates first; full atoms are prepared only for displayed or atom-level analysis targets. Original files and score metadata are preserved.</small><p class="metric-note">Set options here, then choose Folder, Files or ZIP below. Source files are not modified.</p>`;
 dataPane.prepend(box);
 const fields={tool:'loadTool121',population:'loadPopulation121',role:'loadRole121',af3_samples:'loadSamples121',state:'loadState121',generation:'loadGeneration121',structures:'loadStructures121',sequences:'loadSequences121',review:'loadReview121',fast_index:'fastIndex126'};
 for(const [key,id] of Object.entries(fields)){const e=$(id);if(e.type==='checkbox')e.checked=s.importOptions121[key]!==false;else e.value=s.importOptions121[key]||({tool:'auto',role:'query',af3_samples:'merged'}[key]||'');e.addEventListener('change',()=>{read();ctrl.changed()},{signal:ctrl.signal});}
 function read(){for(const [key,id] of Object.entries(fields)){const e=$(id);s.importOptions121[key]=e.type==='checkbox'?e.checked:e.value.trim()}return {...s.importOptions121};}
 function validate(){const o=read();if(!o.structures&&!o.sequences)throw Error('Enable Structures or Sequences in Data > Load options.');return o;}
 for(const [id,label] of [['loadDirectory','Add folder'],['loadStructure','Add files'],['loadZip','ZIP']])if($(id))$(id).textContent=label;
 let busy=false;
 // E5: the new /api/import/* flow (showgn/import.js, installed after construction) is used when present; this function stays as the fallback until E7.
 async function previewAndRun(source,options,reference=false,name='',signal=ctrl.signal){
  if(ctrl.importFlow143&&!s.importLegacy143)return ctrl.importFlow143({source,options,reference,name,signal});
  return previewAndRunLegacy(source,options,reference,name,signal);
 }
 async function previewAndRunLegacy(source,options,reference=false,name='',signal=ctrl.signal){
  const preview=options.review?await api('/api/import120/preview',source,{signal}):{files:1,source:name||'Input',detected:[],suggested:options.tool,warnings:[]};
  if(!preview.files)throw Error('No readable output files in the selected source.');
  const effective={fast_index:true,...options,population:options.population||name||preview.source};
  if(options.review){
   const body=$('dialogBody'),dialog=$('dialog');body.innerHTML=`<h2>Review import</h2><p>${esc(name||preview.source)} / ${preview.files.toLocaleString()} files</p><div class="import-evidence120">${preview.detected.map(d=>`<div><b>${esc(d.label)}</b><small>${d.evidence.map(esc).join('<br>')}</small></div>`).join('')||'<p>Generic output: no tool-specific signature.</p>'}</div><label>Adapter<select id="importTool120">${Object.entries(TOOLS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><p>Structures: ${options.structures?'On':'Off'} / Sequences: ${options.sequences?'On':'Off'} / ${esc(effective.role)} / ${esc(effective.population)}</p>${preview.warnings.map(w=>`<p class="notice120">${esc(w)}</p>`).join('')}<div class="row"><button id="cancelImport120">Cancel</button><span class="grow"></span><button class="primary" id="confirmImport120">Import</button></div>`;
   $('importTool120').value=options.tool==='auto'?preview.suggested:options.tool;
   const go=await new Promise(resolve=>{const ab=new AbortController();let settled=false;const done=v=>{if(settled)return;settled=true;ab.abort();if(dialog.open)dialog.close();resolve(v)};dialog.addEventListener('close',()=>done(false),{signal:ab.signal});signal.addEventListener('abort',()=>done(false),{signal:ab.signal});$('cancelImport120').onclick=()=>done(false);$('confirmImport120').onclick=()=>{effective.tool=$('importTool120').value;done(true)};dialog.showModal();});
   if(!go){status('Import cancelled; loaded data is unchanged.');return false;}
  }
  await ctrl.job(await api('/api/import120/run',{...source,options:effective,original:reference||$('originalFlag')?.checked},{signal}),async r=>{
   if(!r.imported&&r.errors?.length)throw Error(r.errors.slice(0,3).map(x=>x.error||x).join('\n'));
   await ctrl.afterLoad(r,reference);ctrl.suite120?.invalidate();ctrl.sync121?.();
   api('/api/operations121',{action:'Import complete',module:'showgun',detail:`${r.imported} records / ${r.adapter} / ${effective.population}`}).catch(()=>{});
   if(r.import_warnings120?.length)toast(r.import_warnings120.slice(0,3).join('\n'));
   const af=r.af3_merge134;status(af?`${r.imported.toLocaleString()} logical AF3 designs ready / ${af.raw_structure_files.toLocaleString()} structure files integrated / ${r.errors?.length||0} rejected`:`${r.imported.toLocaleString()} records imported / ${r.errors?.length||0} rejected`);
  });return true;
 }
 async function load(sourceProvider,reference=false,name=''){
  if(busy)throw Error('Wait for the current import to finish.');const options=validate(),local=new AbortController();busy=true;ctrl.loading114=true;ctrl.abortActiveImport133=()=>local.abort();const onParent=()=>local.abort();ctrl.signal.addEventListener('abort',onParent,{once:true});ctrl.setLoadProgress114?.({phase:'prepare',fraction:null,detail:'Preparing selected input...'});
  let source=null,done=false;
  try{source=await sourceProvider(local.signal);done=await previewAndRun(source,options,reference,name,local.signal);ctrl.setLoadProgress114?.({phase:'done',fraction:1,detail:done?`${ctrl.rows.length} records ready`:'Import cancelled'});}
  catch(e){const cancelled=e?.name==='AbortError'||local.signal.aborted;ctrl.setLoadProgress114?.({phase:cancelled?'cancelled':'error',fraction:0,detail:cancelled?'Import cancelled':e.message});if(!cancelled)api('/api/operations121',{action:'Import failed',module:'showgun',detail:e.message}).catch(()=>{});if(!cancelled)throw e;}
  finally{ctrl.signal.removeEventListener('abort',onParent);ctrl.abortActiveImport133=null;if(source?.batch&&!done&&!ctrl.running)api('/api/import120/batch/'+source.batch,undefined,{method:'DELETE'}).catch(()=>{});busy=false;ctrl.loading114=false;ctrl.running=false;ctrl.changed();}
 }
 ctrl.loadFiles=(files,reference=false,sourceMode='files')=>{
  const all=Array.from(files||[]);if(!all.length)return Promise.resolve();
  const skip=/(^|\/)(checkpoints|model_params|\.git|\.venv|node_modules)(\/|$)|\.(pt|pkl|pickle|ckpt|safetensors)$/i;
  const keep=all.filter(f=>!skip.test(f.webkitRelativePath||f.name));
  if(!keep.length)return Promise.reject(Error('Choose output sequences/structures, not binary checkpoints.'));
  if(sourceMode==='zip'&&(keep.length!==1||!keep[0].name.toLowerCase().endsWith('.zip')))return Promise.reject(Error('ZIP Load accepts exactly one .zip archive.'));
  if(sourceMode==='files'){
   // A normal file picker does not expose parent directories. Rebuild the AF3
   // run tree from official filename stems so model/sidecars remain associated.
   const used=new Map();for(const f of keep){let path=f.name,m=f.name.match(/^(.+?)(_seed-[^_]+_sample-[^_]+)?_(model\.(?:cif|mmcif|pdb)|confidences\.json|summary_confidences\.json|ranking_scores\.csv|data\.json)$/i);if(m){path=`${m[1]}/${m[2]?m[2].slice(1)+'/':''}${f.name}`}const n=used.get(path)||0;used.set(path,n+1);if(n)path=`_duplicates/${n}/${path}`;try{Object.defineProperty(f,'_ikkiRelativePath',{value:path,configurable:true})}catch{try{f._ikkiRelativePath=path}catch{}}}
  }
  const label=sourceMode==='folder'?(keep[0].webkitRelativePath?.split('/')[0]||'Folder'):sourceMode==='zip'?keep[0].name:`${keep.length} selected file${keep.length===1?'':'s'}`;
  return load(async signal=>{const r=await uploadFiles(keep,signal);return {batch:r.batch,source_mode:sourceMode}},reference,label);
 };
 ctrl.loadPath=()=>load(()=>Promise.resolve({path:$('loadPath').value}));ctrl.getLoadOptions121=read;
 // This parser does not ask for local absolute paths when the browser is remote.
 const input=$('structureInput');if(input)input.accept='.pdb,.cif,.mmcif,.fasta,.fa,.faa,.fas,.fsa,.csv,.tsv,.json,.jsonl,.yaml,.yml,.npz,.txt,.gz';
}
