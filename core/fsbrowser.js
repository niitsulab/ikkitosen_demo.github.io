// Server-side file browser dialog (v2.0.1).  Chooses folders / files on the computer that RUNS the server (for example a cluster node
// reached through Remote-SSH) so nothing has to be uploaded from the browser's computer.
//   pickOnServer({mode:'dir'|'file'|'any', multiple, title, exts:['pdb'], start, label}) -> Promise<string[] | null>
//   isRemoteServer() -> Promise<{remote,reason}>        (decides which entry is the main one: see docs/USER_GUIDE.md)
// Own <dialog> (like ask()), so it can sit on top of another open dialog.  Keyboard: Up/Down/Home/End move, Enter opens a folder or picks a
// file, Backspace / Alt+Left go up, Space toggles (multiple), Ctrl+A selects all, Ctrl+L or "/" edits the path, Esc closes.
import {api} from './api.js';
import {notify} from './notify.js';
const el=(tag,props={},...kids)=>{ const e=Object.assign(document.createElement(tag),props); e.append(...kids); return e; };
const q=o=>{ const p=new URLSearchParams(); for(const [k,v] of Object.entries(o)) if(v!==undefined&&v!==null&&v!=='') p.set(k,String(v)); return '?'+p; };
export const fsApi={
  places:()=>api('/api/fs/places'),
  list:o=>api('/api/fs/list'+q(o)),
  stat:path=>api('/api/fs/stat'+q({path})),
  recent:(path,kind)=>api('/api/fs/recent',{path,kind}),
  bookmark:(path,remove=false)=>api('/api/fs/bookmark',{path,remove}),
  readText:path=>api('/api/fs/read_text'+q({path})),
};
let placesCache=null;
export async function isRemoteServer(){ try{ placesCache=await fsApi.places(); return {remote:!!placesCache.remote,reason:placesCache.reason}; }catch{ return {remote:false,reason:'unknown'}; } }
export const fmtSize=n=>n==null?'':n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':n<1073741824?(n/1048576).toFixed(1)+' MB':(n/1073741824).toFixed(2)+' GB';
export const fmtTime=t=>t?new Date(t*1000).toLocaleString([],{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
const LS='ikki.fs.hidden';

export async function pickOnServer({mode='any',multiple=false,title='Open on server',exts=[],start='',label=''}={}){
  const places=await fsApi.places().catch(e=>{ notify.error('Cannot read the server file list: '+e.message,{key:'fs-places'}); return null; });
  if(!places) return null;
  return new Promise(res=>{
    const d=el('dialog',{className:'fs-dialog',id:'fsDialog'}); d.setAttribute('aria-labelledby','fsTitle'); d.setAttribute('role','dialog');
    const hint=mode==='dir'?'Choose a folder':mode==='file'?'Choose '+(multiple?'files':'a file'):'Choose a folder or '+(multiple?'files':'a file');
    const path=el('input',{className:'fs-path',type:'text',spellcheck:false,autocomplete:'off',title:'Type a path on the server and press Enter (Ctrl+L)'}); path.setAttribute('aria-label','Path on the server');
    const up=el('button',{type:'button',className:'fs-up',textContent:'Up',title:'Parent folder (Backspace)'});
    const crumbs=el('nav',{className:'fs-crumbs'}); crumbs.setAttribute('aria-label','Location');
    const filter=el('input',{className:'fs-filter',type:'search',placeholder:'Filter: name or *.dcd',spellcheck:false}); filter.setAttribute('aria-label','Filter file names');
    const allTypes=el('input',{type:'checkbox'}); const hidden=el('input',{type:'checkbox'}); try{ hidden.checked=localStorage.getItem(LS)==='1'; }catch{}
    const side=el('div',{className:'fs-side'}); const list=el('div',{className:'fs-list',tabIndex:0}); list.setAttribute('role','listbox'); list.setAttribute('aria-label','Files and folders on the server'); list.setAttribute('aria-multiselectable',String(multiple));
    const more=el('button',{type:'button',className:'fs-more',textContent:'Show more',hidden:true});
    const info=el('div',{className:'fs-info',role:'status'}); const sel=el('span',{className:'fs-sel'});
    const cancel=el('button',{type:'button',textContent:'Cancel'}); const ok=el('button',{type:'button',className:'primary',textContent:'Select',disabled:true});
    const star=el('button',{type:'button',className:'fs-star',textContent:'Bookmark',title:'Add this folder to Places'});
    d.append(el('h2',{id:'fsTitle',textContent:title}),
      el('p',{className:'fs-sub',textContent:`${hint}${label?' · '+label:''}${exts.length?' · '+exts.map(e=>'.'+e.replace(/^\./,'')).join(' '):''}. These are files on the server computer; nothing is uploaded.`}),
      el('div',{className:'fs-bar'},up,path,star),crumbs,
      el('div',{className:'fs-bar'},filter,el('label',{className:'inline'},hidden,' Hidden files'),...(exts.length?[el('label',{className:'inline'},allTypes,' All file types')]:[])),
      el('div',{className:'fs-main'},side,el('div',{className:'fs-listwrap'},list,more)),
      info,el('div',{className:'row dlg-actions fs-actions'},sel,el('span',{className:'grow'}),cancel,ok));
    document.body.append(d);
    let cur='',rows=[],active=-1,chosen=new Set(),offset=0,total=0,loading=0,filterTimer=null,done=false;
    const finish=v=>{ if(done) return; done=true; clearTimeout(filterTimer); if(d.open) d.close(); d.remove(); res(v); };
    d.addEventListener('close',()=>finish(null)); d.addEventListener('cancel',()=>{});
    const pathOf=r=>(cur.endsWith('/')?cur:cur+'/')+r.name;
    const selectable=r=>(r.kind==='dir'&&mode!=='file')||(r.kind==='file'&&mode!=='dir');
    function paintSel(){
      for(const [i,n] of [...list.children].entries()){ const r=rows[i]; if(!r||!n.classList) continue; n.classList.toggle('on',chosen.has(r.name)); n.classList.toggle('active',i===active); n.setAttribute('aria-selected',String(chosen.has(r.name))); }
      const n=chosen.size; let text='',can=false;
      if(n===0&&mode!=='file'){ text='This folder: '+cur; can=true; } else if(n){ text=n===1?[...chosen][0]:n+' selected'; can=true; }
      sel.textContent=text; sel.title=text; ok.disabled=!can; ok.textContent=n===0&&mode!=='file'?'Select this folder':'Select';
      const a=list.children[active]; if(a&&a.scrollIntoView) a.scrollIntoView({block:'nearest'});
    }
    function drawRows(append){
      const base=append?rows.length-0:0; const frag=document.createDocumentFragment();
      const from=append?list.children.length:0; if(!append) list.replaceChildren();
      for(const r of rows.slice(from)){
        const n=el('div',{className:'fs-row fs-'+r.kind+(r.readable?'':' fs-dim')}); n.setAttribute('role','option'); n.dataset.name=r.name;
        const icon=el('span',{className:'fs-icon',textContent:r.kind==='dir'?'▸':r.kind==='file'?'·':'?'}); icon.setAttribute('aria-hidden','true');
        n.append(icon,el('span',{className:'fs-name',textContent:r.name+(r.kind==='dir'?'/':''),title:r.symlink?`link to ${r.target||''}`:r.name}),
          el('span',{className:'fs-flag',textContent:r.symlink?'link':(r.readable?'':'locked')}),el('span',{className:'fs-size',textContent:r.kind==='dir'?'':fmtSize(r.size)}),el('span',{className:'fs-time',textContent:fmtTime(r.mtime)}));
        n.title=(r.readable?'':(r.symlink&&r.target_allowed===false?'Outside the folders this server may show: ':'Not readable: '))+n.querySelector('.fs-name').title;
        frag.append(n);
      }
      list.append(frag);
    }
    async function go(p,{keep=false}={}){
      const my=++loading; info.textContent='Loading…';
      try{
        const r=await fsApi.list({path:p,show_hidden:hidden.checked,pattern:filter.value.trim(),exts:allTypes.checked?'':exts.join(','),dirs_only:mode==='dir',limit:500,offset:0});
        if(my!==loading) return; cur=r.path; rows=r.entries; total=r.total; offset=r.entries.length; if(!keep) chosen=new Set(); active=rows.length?0:-1;
        path.value=cur; up.disabled=!r.parent; up.dataset.parent=r.parent||'';
        crumbs.replaceChildren(...r.breadcrumbs.flatMap((c,i)=>[...(i>1?[el('span',{className:'fs-sep',textContent:'/'})]:[]),c.allowed?el('button',{type:'button',className:'fs-crumb',textContent:c.name||'/',onclick:()=>go(c.path)}):el('span',{className:'fs-crumb off',textContent:c.name||'/'})]));
        drawRows(false); more.hidden=!r.has_more; info.textContent=`${total.toLocaleString()} item${total===1?'':'s'}${r.has_more?` (showing ${rows.length})`:''}${filter.value.trim()?' matching the filter':''}`;
        star.textContent=places.bookmarks.some(b=>b.path===cur)?'Remove bookmark':'Bookmark'; paintSel();
      }catch(e){ if(my!==loading) return; info.textContent=e.message; info.classList.add('err'); setTimeout(()=>info.classList.remove('err'),4000); if(!cur) throw e; path.value=cur; }
    }
    more.onclick=async()=>{ const r=await fsApi.list({path:cur,show_hidden:hidden.checked,pattern:filter.value.trim(),exts:allTypes.checked?'':exts.join(','),dirs_only:mode==='dir',limit:500,offset}); rows=rows.concat(r.entries); offset+=r.entries.length; drawRows(true); more.hidden=!r.has_more; info.textContent=`${total.toLocaleString()} items (showing ${rows.length})`; paintSel(); };
    function paintSide(){
      const sec=(t,items)=>items.length?[el('h4',{textContent:t}),...items.map(it=>el('button',{type:'button',className:'fs-place',textContent:it.name,title:it.path,onclick:()=>go(it.path)}))]:[];
      const base=n=>n.split('/').filter(Boolean).pop()||'/';
      side.replaceChildren(...sec('Places',[{name:'Home',path:places.home},{name:'Start folder',path:places.cwd},...(places.workspace?[{name:'Workspace',path:places.workspace}]:[]),
        ...places.roots.filter(r=>![places.home,places.cwd,places.workspace].includes(r.path)).map(r=>({name:base(r.path),path:r.path}))]),
        ...sec('Bookmarks',places.bookmarks.map(b=>({name:b.name,path:b.path}))),...sec('Recent',places.recent.slice(0,8).map(r=>({name:base(r.path),path:r.path}))));
    }
    star.onclick=async()=>{ try{ const has=places.bookmarks.some(b=>b.path===cur); const r=await fsApi.bookmark(cur,has); places.bookmarks=r.bookmarks; paintSide(); star.textContent=has?'Bookmark':'Remove bookmark'; }catch(e){ notify.error(e.message); } };
    async function enter(r){ if(r.kind==='dir'){ if(!r.readable){ info.textContent=r.symlink&&r.target_allowed===false?'That link leads outside the folders this server may show.':'Not readable: '+r.name; return; } await go(pathOf(r)); } else if(selectable(r)) await commit([pathOf(r)],'file'); }
    async function commit(paths,kind){
      const out=paths&&paths.length?paths:[cur]; kind=paths&&paths.length?kind:'dir';
      try{ await fsApi.recent(out[0],kind).catch(()=>{}); }finally{ finish(out); }
    }
    ok.onclick=()=>{ const names=[...chosen]; if(!names.length){ commit(null); return; } const k=rows.find(r=>r.name===names[0])?.kind||'file'; commit(names.map(n=>(cur.endsWith('/')?cur:cur+'/')+n),k==='dir'?'dir':'file'); };
    cancel.onclick=()=>finish(null);
    up.onclick=()=>{ if(up.dataset.parent) go(up.dataset.parent); };
    list.addEventListener('click',e=>{
      const n=e.target.closest('.fs-row'); if(!n) return; const i=[...list.children].indexOf(n); const r=rows[i]; if(!r) return; active=i;
      if(selectable(r)){ if(multiple&&(e.ctrlKey||e.metaKey||e.shiftKey)){ chosen.has(r.name)?chosen.delete(r.name):chosen.add(r.name); } else { chosen=new Set([r.name]); } } else chosen=new Set();
      paintSel(); list.focus();
    });
    list.addEventListener('dblclick',e=>{ const n=e.target.closest('.fs-row'); if(!n) return; const r=rows[[...list.children].indexOf(n)]; if(r) enter(r).catch(x=>notify.error(x.message)); });
    list.addEventListener('keydown',e=>{
      const move=i=>{ active=Math.max(0,Math.min(rows.length-1,i)); if(!multiple||!e.shiftKey){ const r=rows[active]; chosen=r&&selectable(r)?new Set([r.name]):new Set(); } else { const r=rows[active]; if(r&&selectable(r)) chosen.add(r.name); } paintSel(); };
      if(e.key==='ArrowDown'){ e.preventDefault(); move(active+1); } else if(e.key==='ArrowUp'){ e.preventDefault(); move(active-1); }
      else if(e.key==='Home'){ e.preventDefault(); move(0); } else if(e.key==='End'){ e.preventDefault(); move(rows.length-1); }
      else if(e.key==='Enter'){ e.preventDefault(); if(e.ctrlKey||e.metaKey){ ok.click(); } else { const r=rows[active]; if(r) enter(r).catch(x=>notify.error(x.message)); else if(mode!=='file') ok.click(); } }
      else if(e.key==='Backspace'||(e.altKey&&e.key==='ArrowLeft')){ e.preventDefault(); up.click(); }
      else if(e.key===' '&&multiple){ e.preventDefault(); const r=rows[active]; if(r&&selectable(r)){ chosen.has(r.name)?chosen.delete(r.name):chosen.add(r.name); paintSel(); } }
      else if((e.key==='a'||e.key==='A')&&(e.ctrlKey||e.metaKey)&&multiple){ e.preventDefault(); chosen=new Set(rows.filter(selectable).map(r=>r.name)); paintSel(); }
      else if(e.key==='/'||((e.key==='l'||e.key==='L')&&(e.ctrlKey||e.metaKey))){ e.preventDefault(); path.focus(); path.select(); }
    });
    path.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); const v=path.value.trim(); fsApi.stat(v).then(s=>{ if(s.kind==='dir') return go(s.path); const parent=s.path.replace(/\/[^/]*$/,'')||'/'; return go(parent).then(()=>{ chosen=new Set([s.name]); active=rows.findIndex(r=>r.name===s.name); paintSel(); }); }).catch(x=>{ info.textContent=x.message; info.classList.add('err'); }); } else if(e.key==='Escape'){ path.value=cur; list.focus(); e.stopPropagation(); e.preventDefault(); } });
    filter.addEventListener('input',()=>{ clearTimeout(filterTimer); filterTimer=setTimeout(()=>go(cur).catch(()=>{}),250); });
    allTypes.onchange=()=>go(cur,{keep:true}).catch(()=>{});
    hidden.onchange=()=>{ try{ localStorage.setItem(LS,hidden.checked?'1':'0'); }catch{} go(cur,{keep:true}).catch(()=>{}); };
    paintSide(); d.showModal();
    const first=start||places.recent[0]?.path&&(places.recent[0].kind==='dir'?places.recent[0].path:places.recent[0].path.replace(/\/[^/]*$/,'')||'/')||places.cwd||places.home;
    go(first).catch(()=>go(places.home)).catch(e=>{ notify.error(e.message,{key:'fs-open'}); finish(null); }).then(()=>list.focus());
  });
}

/** Shared by every "Import a Python analysis" button: choose a .py on the server, resolve to {path,name,code}; null when cancelled. */
export async function pickAnalysisSource(opts={}){
  const r=await pickOnServer({mode:'file',title:'Import analysis file from server',exts:['py'],...opts}); if(!r) return null;
  return fsApi.readText(r[0]);
}
