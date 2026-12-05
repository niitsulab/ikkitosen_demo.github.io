import {ask} from './core/dialogs.js';
import {$,api,esc,toast,download} from './common.js';
export async function operationLog121(){
 const r=await api('/api/operations121?limit=1000');
 $('dialogBody').innerHTML='<div class="row"><h2 class="grow">Operation log</h2><button id="exportOperations121">Export JSON</button></div><p>Actions, selections, parameters and import outcomes. Not HTTP traffic. Source file contents and Python code are not recorded here.</p><input id="findOperation121" placeholder="Find an action / design / parameter"><div class="operations-scroll121"><table class="operations-table121"><thead><tr><th>Time</th><th>Workspace</th><th>Action</th><th>Details</th></tr></thead><tbody id="operationRows121"></tbody></table></div>';
 const draw=()=>{const q=$('findOperation121').value.toLowerCase();$('operationRows121').innerHTML=r.items.slice().reverse().filter(x=>JSON.stringify(x).toLowerCase().includes(q)).map(x=>`<tr><td>${esc(x.time)}</td><td>${esc(x.module)}</td><td>${esc(x.action)}</td><td>${esc(x.detail||'')}${x.count!==undefined?' / '+x.count:''}</td></tr>`).join('');};
 $('findOperation121').oninput=draw;$('exportOperations121').onclick=()=>download(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}),'IkkiTosen_operation_log.json');draw();$('dialog').showModal();
}
export function operationCapture121(getCurrent){
 let timer=null;
 const send=(action,detail='')=>api('/api/operations121',{action,module:getCurrent(),detail}).catch(()=>{});
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.closest('.original-launcher121')||b.closest('.previous-list121'))return;
  const text=(b.getAttribute('aria-label')||b.textContent||'').trim().replace(/\s+/g,' ').slice(0,100);
  if(text)send(text,b.dataset.id?'Design '+b.dataset.id:b.dataset.column?'Aligned position '+(+b.dataset.column+1):'');
 },{capture:true});
 document.addEventListener('change',e=>{
  const n=e.target;if(!['SELECT','INPUT'].includes(n.tagName)||['password','file'].includes(n.type)||n.closest('#dialog'))return;
  if(/code|python|token|secret|password|key/i.test(n.id))return;
  const field=n.closest('label')?.textContent.split('\n')[0].trim().slice(0,80)||n.id||'Control';
  const value=n.type==='checkbox'?(n.checked?'On':'Off'):n.tagName==='SELECT'?n.selectedOptions[0]?.textContent:n.value;
  clearTimeout(timer);timer=setTimeout(()=>send('Change '+field,String(value||'').slice(0,350)),160);
 },{capture:true});
 return send;
}
export async function previousBrowser121(hooks){
 if(!(await ask('Open previous data? Loading a selected source will replace the CURRENT working data. A recovery copy is retained. Cancel or an invalid source will leave current data unchanged.',{title:'Open previous data',confirm:'Continue'})))return;
 await hooks.save();const grant=await api('/api/workspace121/begin',{confirmed:true}),dialog=$('dialog');let selected=grant.path,current=grant.path,completed=false,committing=false;
 $('dialogBody').innerHTML=`<h2>Previous data / workspace</h2><p>This browser shows folders on the server computer. Current workspace: <code>${esc(grant.current)}</code></p><div class="row"><input id="previousPath121"><button id="previousGo121">Open folder</button><button id="previousUp121">Up</button></div><div class="previous-list121" id="previousList121"></div><p id="previousSelection121"></p><p class="notice120">A saved workspace restores its catalog and settings. PDB / CIF / FASTA / CSV / ZIP or output folders are imported into a new staged ShowGN workspace. Replacement occurs only after validation. Existing input files are never deleted.</p><div class="row"><button id="previousCancel121">Cancel</button><button id="previousHere121">Select this folder</button><span class="grow"></span><button id="previousLoad121" class="primary">Load selected data</button></div><p id="previousStatus121"></p>`;
 let parent=current;
 function setSelected(p){selected=p;$('previousSelection121').textContent='Selected: '+p;}
 async function browse(p){const r=await api('/api/workspace121/browse',{ticket:grant.ticket,path:p});current=r.path;parent=r.parent;$('previousPath121').value=current;setSelected(current);const h=$('previousList121');h.replaceChildren();for(const item of r.items){const row=document.createElement('div');row.className='previous-item121';const pick=document.createElement('button');pick.className='grow';pick.textContent=item.name;pick.onclick=()=>setSelected(item.path);row.append(pick);const tag=document.createElement('small');tag.textContent=item.workspace?'Workspace':item.directory?'Folder':'File';row.append(tag);if(item.directory){const b=document.createElement('button');b.textContent='Open';b.onclick=()=>browse(item.path).catch(e=>toast(e.message));row.append(b)}h.append(row)}}
 const preventCancel=e=>{if(committing)e.preventDefault()};dialog.addEventListener('cancel',preventCancel);
 const close=()=>{dialog.removeEventListener('cancel',preventCancel);if(!completed&&!committing)api('/api/workspace121/cancel',{ticket:grant.ticket}).catch(()=>{});};dialog.addEventListener('close',close,{once:true});
 $('previousGo121').onclick=()=>browse($('previousPath121').value).catch(e=>toast(e.message));$('previousUp121').onclick=()=>browse(parent).catch(e=>toast(e.message));$('previousHere121').onclick=()=>setSelected(current);$('previousCancel121').onclick=()=>dialog.close();
 $('previousLoad121').onclick=async()=>{
  if(committing||!(await ask('Replace the current loaded data with:\n'+selected+'\n\nContinue?',{title:'Replace current data',confirm:'Replace data',danger:true})))return;
  committing=true;for(const b of dialog.querySelectorAll('button'))b.disabled=true;$('previousLoad121').disabled=true;$('previousCancel121').disabled=true;$('previousStatus121').textContent='Validating and staging the source. Do not close this tab.';
  try{await hooks.beforeReset();const r=await api('/api/workspace121/restore',{ticket:grant.ticket,path:selected,confirmed:true,options:hooks.options()});completed=true;$('previousStatus121').textContent='Loaded. Recovery copy: '+r.backup;hooks.done();}
  catch(e){hooks.failed();committing=false;for(const b of dialog.querySelectorAll('button'))b.disabled=false;$('previousLoad121').disabled=false;$('previousCancel121').disabled=false;$('previousStatus121').textContent=e.message;toast(e.message)};
 };
 dialog.showModal();await browse(grant.path);
}
