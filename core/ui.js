// Small UI helpers shared by the shell: save badge states (5.2.1), live regions / landmarks (5.4), the notification bell, the Keep-workspace action.
import {notify,paintBell} from './notify.js';
import * as dialogs from './dialogs.js';
import {api,workspace} from './api.js';
import {setConfig as setCommonConfig} from '../common.js';
export const $=id=>document.getElementById(id);
export const el=(tag,props={},...kids)=>{ const e=Object.assign(document.createElement(tag),props); e.append(...kids); return e; };
let cfg={};
export const setConfig=c=>{ cfg=c||{}; };
/** truthful save badge: dirty | saving | saved | failed */
export function setSaveBadge(kind){
  const b=$('saveBadge'); if(!b) return;
  const persistent=cfg.workspace_kind?cfg.workspace_kind!=='temp':cfg.persistent!==false;
  b.dataset.state=kind; if(kind==='saved') b.dataset.kept=String(persistent);
  b.textContent={dirty:'Unsaved changes',saving:'Saving…',failed:'Save failed',saved:persistent?`Saved · ${cfg.workspace_name||'workspace'}`:'Saved (temporary workspace)'}[kind];
  b.title=kind==='saved'&&!persistent?'This workspace is deleted when you Quit. Use Workspace › Keep this workspace to keep it.':'';
}
export function announce(text){ const a=$('a11yAnnounce'); if(!a) return; a.textContent=''; requestAnimationFrame(()=>{ a.textContent=text; }); }
/** landmarks, live regions and the notification bell; safe to call twice */
export function installChrome(){
  if(!$('a11yAnnounce')){ const a=el('div',{id:'a11yAnnounce',className:'sr-only'}); a.setAttribute('aria-live','polite'); a.setAttribute('role','status'); document.body.append(a); }
  $('statusText')?.setAttribute('role','status'); $('statusText')?.setAttribute('aria-live','polite');
  $('app')?.setAttribute('tabindex','-1');
  if(!document.querySelector('.skip-link')){ const s=el('a',{className:'skip-link',href:'#app',textContent:'Skip to main content'}); s.addEventListener('click',e=>{ e.preventDefault(); $('app')?.focus(); }); document.body.prepend(s); }
  const foot=document.querySelector('footer');
  if(foot&&!$('notifyBell')){ const b=el('button',{type:'button',id:'notifyBell',textContent:'Notices'}); b.dataset.hitExtended=''; b.addEventListener('click',showHistory); foot.append(b); }
  paintBell();
}
export function showHistory(){
  const wrap=el('div',{className:'n-history'}); const rows=notify.history().slice().reverse();
  const bar=el('div',{className:'row n-history-bar'});
  const sel=el('select',{id:'notifyFilter'}); sel.setAttribute('aria-label','Filter by kind');
  for(const k of ['all','error','warning','success','info']) sel.append(el('option',{value:k,textContent:k==='all'?'All kinds':k}));
  const clear=el('button',{type:'button',textContent:'Clear history'}), copy=el('button',{type:'button',textContent:'Copy'});
  bar.append(sel,el('span',{className:'grow'}),copy,clear);
  const list=el('ul',{className:'n-history-list'});
  const draw=()=>{ list.replaceChildren(); const f=sel.value; const shown=rows.filter(r=>f==='all'||r.kind===f);
    if(!shown.length) list.append(el('li',{className:'muted',textContent:'No notifications.'}));
    for(const r of shown){ const li=el('li',{className:`n-h n-h-${r.kind}`}); const t=new Date(r.time).toLocaleTimeString();
      li.append(el('b',{textContent:r.kind}),' ',el('span',{className:'muted',textContent:t}),' ',el('span',{textContent:r.text+(r.count>1?` ×${r.count}`:'')})); list.append(li); } };
  sel.onchange=draw; draw();
  clear.onclick=()=>{ notify.clearHistory(); dialogs.close(); };
  copy.onclick=()=>navigator.clipboard?.writeText(rows.map(r=>`${new Date(r.time).toISOString()} ${r.kind} ${r.text}`).join('\n')).catch(()=>{});
  wrap.append(bar,list); dialogs.open('Notifications',wrap);
}

/** Workspace > Keep this workspace: promote a disposable workspace, refresh the configuration, make the badge truthful. */
export async function keepWorkspace(name){
  const r=await workspace.keep(name);
  const c=await api('/api/config'); setCommonConfig(c); setConfig(c);
  setSaveBadge('saved');
  if(r.kept) notify.success(`Workspace kept: ${r.path}`,{key:'workspace-kept'}); else notify.info('This workspace is already kept.');
  return r;
}
