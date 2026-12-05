import {$,api,esc,toast,status,uploadFiles} from './common.js';
export function enhanceImport120(ctrl){
 const input=$('structureInput');if(input)input.accept+=',.gz,.npz,.csv,.tsv,.jsonl,.yaml,.yml,.txt';
 let pending=false;
 async function wizard(source,original=false,reference=false,displayName=''){
  if(pending)throw Error('An import dialog is already open');pending=true;
  let completed=false;
  try{
   status('Inspecting output directory and sidecar metadata...');
   const preview=await api('/api/import120/preview',source,{signal:ctrl.signal});
   const dialog=$('dialog'),body=$('dialogBody'),abort=new AbortController();
   body.innerHTML=`<div class="import-head120"><small>SHOWGUN / SMART IMPORT</small><h2>Recognise. Review. Import.</h2><p>${esc(displayName||preview.source)} &middot; ${preview.files.toLocaleString()} files</p></div>
   <div class="import-evidence120">${preview.detected.length?preview.detected.map(d=>`<div><b>${esc(d.label)}</b><small>${d.evidence.map(esc).join('<br>')}</small></div>`).join(''):'<p>No tool-specific signature. Choose a tool explicitly, or use Generic. FASTA alone does not identify its generator.</p>'}</div>
   <div class="import-grid120"><label>Adapter<select id="importTool120">${Object.entries(preview.tools).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select></label><label>Population<input id="importPopulation120" value="${esc(displayName||preview.source)}"></label>
   <label>Population role<select id="importRole120"><option value="query">Query / designed sequences</option><option value="reference">Reference / known or natural sequences</option></select></label><label>AF3 records<select id="importSamples120"><option value="merged">Merged design (recommended)</option><option value="top">Top-level model only</option><option value="samples">Seed / sample models</option><option value="all">All structure files</option></select></label>
   <label>State label<input id="importState120" placeholder="Optional: State A / State B"></label><label>Generation<input id="importGeneration120" placeholder="Optional: 0 / 1 / MD-redesign"></label></div>
   <div class="row"><label class="inline"><input id="importStructures120" type="checkbox" checked> Structures</label><label class="inline"><input id="importSequences120" type="checkbox" checked> Sequences / sequence tables</label></div>
   <details><summary>Table columns and file inventory</summary><pre>${esc(JSON.stringify({extensions:preview.extensions,tables:preview.tables},null,2))}</pre></details>
   <p class="notice120">No inference models are run. Pickle / Torch files are not deserialized automatically. Ambiguous associations remain separate; source files and native metric names are preserved.</p>
   ${preview.warnings.map(w=>`<p class="notice120">${esc(w)}</p>`).join('')}
   <div class="row import-actions120"><button id="cancelImport120">Cancel</button><span class="grow"></span><button id="confirmImport120" class="primary">Import population</button></div>`;
   $('importTool120').value=preview.suggested;
   const options=await new Promise(resolve=>{
    let settled=false;const done=v=>{if(settled)return;settled=true;abort.abort();if(dialog.open)dialog.close();resolve(v)};
    dialog.addEventListener('close',()=>done(null),{signal:abort.signal});ctrl.signal.addEventListener('abort',()=>done(null),{signal:abort.signal,once:true});
    $('cancelImport120').onclick=()=>done(null);
    $('confirmImport120').onclick=()=>{
     if(!$('importStructures120').checked&&!$('importSequences120').checked){toast('Enable structures or sequences');return;}
     done({tool:$('importTool120').value,population:$('importPopulation120').value.trim(),role:$('importRole120').value,
       state:$('importState120').value.trim(),generation:$('importGeneration120').value.trim(),af3_samples:$('importSamples120').value,
       structures:$('importStructures120').checked,sequences:$('importSequences120').checked});
    };dialog.showModal();
   });
   if(!options){status('Import cancelled.');return;}
   const reply=await api('/api/import120/run',{...source,options,original},{signal:ctrl.signal});
   await ctrl.job(reply,async r=>{await ctrl.afterLoad(r,reference);ctrl.suite120?.invalidate();status(`${r.imported.toLocaleString()} designs imported / ${r.adapter} / ${r.population}`);if(r.import_warnings120?.length)toast(r.import_warnings120.slice(0,3).join('\n'));});completed=true;
  }finally{pending=false;if(source.batch&&!completed&&!ctrl.running)api('/api/import120/batch/'+source.batch,undefined,{method:'DELETE'}).catch(()=>{});}
 }
 ctrl.loadFiles=async(files,reference=false)=>{
  if(!files?.length)return;
  const all=Array.from(files),skip=/(^|\/)(checkpoints|model_params|\.git|\.venv|node_modules)(\/|$)|\.(pt|pkl|pickle|ckpt|safetensors)$/i;
  const keep=all.filter(f=>!skip.test(f.webkitRelativePath||f.name));
  if(!keep.length)throw Error('Only binary model/checkpoint artifacts were selected. Use the trusted-input ESM converter (not a sandbox) or choose sequence/structure outputs.');
  if(keep.length!==all.length)toast(`${all.length-keep.length} model/checkpoint files skipped; no automatic deserialization.`);
  const uploaded=await uploadFiles(keep,ctrl.signal);const name=keep[0].webkitRelativePath?.split('/')[0]||keep[0].name;
  return wizard({batch:uploaded.batch},reference||!!$('originalFlag')?.checked,reference,name);
 };
 ctrl.loadPath=()=>wizard({path:$('loadPath').value},!!$('originalFlag')?.checked);
 ctrl.importWizard120=wizard;
}
