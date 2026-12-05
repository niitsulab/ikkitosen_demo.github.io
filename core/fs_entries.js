// Entry points of the server file browser (v2.0.1): adds "Open on server…" to ShowGN's Load area, "on server" pickers to SomaTO's Load Topology /
// Load Trajectory and to its "Import Python code".  A MutationObserver adds them when those screens are built; the screens' own code is not edited.
// If the server looks remote (Remote-SSH, ikkitosen slurm, SSH_CONNECTION, or the IKKITOSEN_REMOTE setting) the server entry is the main one and the
// browser-upload entry becomes the secondary "upload from this computer" one.
import {pickOnServer,pickAnalysisSource,isRemoteServer,fsApi} from './fsbrowser.js';
import {notify} from './notify.js';
const $=id=>document.getElementById(id);
const base=p=>String(p).split(/[\\/]/).pop();
const TOP_EXTS=['pdb','gro','psf','prmtop','parm7','top','tpr','cif','mmcif','mol2','pqr','xyz','crd'];
const TRAJ_EXTS=['xtc','dcd','trr','nc','netcdf','mdcrd','crd','trj','h5md','pdb','gro','xyz'];
let remote={remote:false,reason:'local'};
const ctrl=()=>globalThis.IKKI?.controller;

function addShowgn(){
  const dir=$('loadDirectory'); if(!dir||dir.dataset.fs) return; dir.dataset.fs='1';
  const row=dir.parentElement;
  const b=Object.assign(document.createElement('button'),{type:'button',id:'openOnServerFs',className:'full'+(remote.remote?' primary':''),textContent:'Open on server…'});
  b.title='Choose a folder or file on the computer that runs IkkiTosen. Nothing is uploaded; the original files are not changed.';
  const note=Object.assign(document.createElement('small'),{id:'openOnServerNote',textContent:remote.remote?'This server is on another computer (SSH / Slurm): choose its files here instead of uploading.':'Reads files in place on the server; no upload.'});
  b.onclick=async()=>{
    const c=ctrl(); if(!c||typeof c.loadPath!=='function'){ notify.error('Open the ShowGN screen first.'); return; }
    const r=await pickOnServer({mode:'any',multiple:false,title:'Open on server: designs'}).catch(e=>{ notify.error(e.message); return null; });
    if(!r) return;
    const inp=$('loadPath'); if(inp) inp.value=r[0];
    c.s.loadPath=r[0];
    try{ await c.loadPath(); }catch(e){ if(e?.name!=='AbortError') notify.error(e.message,{details:e.stack}); }
  };
  row.before(b); row.before(note);
}

function setSomaPath(kind,path){
  const c=ctrl(); if(!c) return; const s=c.s, root=c.root||document, k=kind==='top'?'topology':'trajectory', K=kind==='top'?'Topology':'Trajectory';
  const pend=c.pendingSystem143;                                   // the Data box state (release143fix.js); the path is stored as is: read in place, never copied
  if(pend){ pend[k+'Generation']++; pend[k+'Path']=path; pend[k+'DisplayName']=base(path); }
  s[k+'Path138']=path; const legacy=root.querySelector('#'+k+'Path'); if(legacy) legacy.value=path;
  if(kind==='top'){ const name=$('somaSystemName143'); if(name&&!name.value) name.value=base(path).replace(/\.[^.]+$/,''); }
  c.paintSomaData143?.(); const out=$('soma'+K+'Name143'); if(out){ out.title=path; out.dataset.onServer='1'; }
  c.changed?.(); notify.info(K+' set from the server (read in place, not copied): '+base(path));
}

async function pickSoma(kind){
  const r=await pickOnServer({mode:'file',title:kind==='top'?'Load Topology from server':'Load Trajectory from server',exts:kind==='top'?TOP_EXTS:TRAJ_EXTS,label:kind==='top'?'topology':'trajectory (read in place, never copied)'}).catch(e=>{ notify.error(e.message); return null; });
  if(r) setSomaPath(kind,r[0]);
}

function addSoma(){
  const lt=$('somaTopologyLoad143'),lj=$('somaTrajectoryLoad143'); if(!lt||!lj||lt.dataset.fs) return; lt.dataset.fs='1';
  const anchor=$('somaSystemName143')?.closest('label'); if(!anchor) return;
  const mk=(id,text,fn,title)=>Object.assign(document.createElement('button'),{type:'button',id,textContent:text,title,onclick:()=>fn()});
  const row=Object.assign(document.createElement('div'),{className:'two',id:'somaServerRow'});
  if(remote.remote){
    // capture phase on the button itself runs before the screen's own "open the upload picker" handler, which is then not called
    lt.addEventListener('click',e=>{ e.stopImmediatePropagation(); e.preventDefault(); pickSoma('top'); },true);
    lj.addEventListener('click',e=>{ e.stopImmediatePropagation(); e.preventDefault(); pickSoma('traj'); },true);
    lt.title='Choose the topology on the server (Remote-SSH / Slurm)'; lj.title='Choose the trajectory on the server; it is read in place, not uploaded';
    row.append(mk('uploadTopologyFs','Upload topology…',()=>$('somaTopologyFile143')?.click(),'Upload a topology from the computer running the browser'),
               mk('uploadTrajectoryFs','Upload trajectory…',()=>$('somaTrajectoryFile143')?.click(),'Upload a trajectory from the computer running the browser (slow for large files)'));
  }else{
    row.append(mk('serverTopologyFs','Topology on server…',()=>pickSoma('top'),'Choose a topology file on the computer that runs IkkiTosen'),
               mk('serverTrajectoryFs','Trajectory on server…',()=>pickSoma('traj'),'Choose a trajectory on the server; read in place, not copied'));
  }
  anchor.before(row);
}

async function importFromServer(){
  const input=$('analysisFile'); if(!input) return;
  const src=await pickAnalysisSource().catch(e=>{ notify.error(e.message); return null; }); if(!src) return;
  const dt=new DataTransfer(); dt.items.add(new File([src.code],src.name,{type:'text/x-python'}));
  input.files=dt.files; input.dispatchEvent(new Event('change',{bubbles:true}));      // the existing Import handler takes it from here
}

function addImport(){
  const btn=$('importAnalysis'); if(!btn||btn.dataset.fs) return; btn.dataset.fs='1';
  const sb=Object.assign(document.createElement('button'),{type:'button',id:'importAnalysisServerFs',textContent:'Import from server…',title:'Choose a .py analysis file on the server'});
  sb.onclick=()=>importFromServer().catch(e=>notify.error(e.message));
  if(remote.remote){ const up=btn.onclick; btn.onclick=()=>importFromServer().catch(e=>notify.error(e.message)); sb.textContent='Upload .py…'; sb.title='Upload a .py from the computer running the browser'; sb.onclick=()=>up?.call(btn); btn.textContent='Import from server…'; }
  btn.after(sb);
}

export async function install(IKKI2){
  remote=await isRemoteServer();
  IKKI2.fs={pickOnServer,pickAnalysisSource,isRemoteServer,api:fsApi,remote:()=>remote,importAnalysisFromServer:importFromServer};
  let queued=false; const scan=()=>{ queued=false; try{ addShowgn(); addSoma(); addImport(); }catch(e){ console.error('[fs] entry',e); } };
  new MutationObserver(()=>{ if(!queued){ queued=true; requestAnimationFrame(scan); } }).observe(document.body,{childList:true,subtree:true});
  scan();
}
