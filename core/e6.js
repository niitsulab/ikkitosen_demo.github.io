// E6 unit (design 03 5.x, 8.x): cross-cutting behaviour that belongs to no single pane.
//   - DPR changes (browser zoom, moving the window to another monitor) redraw every canvas
//   - a background tab pauses SomaTO playback and tells you when you come back (with Resume)
//   - a "connection lost" band while the local server does not answer (net.js decides; this only shows it)
//   - header: version moves to About; PrevState becomes the Workspace menu (Operation log / Open a previous data folder / Keep this workspace / About)
// Nothing here changes the size or position of a pane: the band and the menu are position:fixed overlays.
import {notify} from './notify.js';
import {open as openDialog} from './dialogs.js';
import {config} from '../common.js';

function watchDpr(){
  try{
    const mq=matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    mq.addEventListener('change',()=>{ window.dispatchEvent(new Event('resize')); watchDpr(); },{once:true});
  }catch{}
}

function backgroundPause(){
  let pausedByHidden=null;
  document.addEventListener('visibilitychange',()=>{
    const c=globalThis.IKKI?.controller;
    if(document.hidden){
      if(c&&c.playing&&typeof c.pause==='function'){ pausedByHidden=c; c.pause(); }
    }else if(pausedByHidden){
      const ctrl=pausedByHidden; pausedByHidden=null;
      if(ctrl===globalThis.IKKI?.controller&&!ctrl.closed)
        notify.info('Playback was paused while this tab was in the background.',{key:'bg-paused',action:{label:'Resume',run:()=>ctrl.play?.()}});
    }
  });
}

function netBand(net){
  const band=document.createElement('div'); band.id='netBand'; band.className='net-band'; band.setAttribute('role','alert'); band.hidden=true;
  band.innerHTML='<strong>Disconnected</strong><span>The local IkkiTosen server does not answer. Your data is safe on the server; retrying.</span>';
  document.body.append(band);
  net.onChange(online=>{ band.hidden=online; });
}

function workspaceMenu(){
  const btn=document.getElementById('prevStateButton115'); if(!btn||btn.dataset.e6menu) return;
  btn.dataset.e6menu='1'; const openPrevious=btn.onclick; const logBtn=document.getElementById('logButton115');
  btn.textContent='Workspace ▾'; btn.title='Workspace: operation log, previous data, keep, about'; btn.setAttribute('aria-haspopup','menu'); btn.setAttribute('aria-expanded','false');
  if(logBtn) logBtn.hidden=true;                                   // reachable from the menu (the button stays in the DOM: its handler is the implementation)
  const ver=document.getElementById('uiBuild142'); if(ver) ver.hidden=true;
  const menu=document.createElement('div'); menu.id='workspaceMenu'; menu.className='ws-menu'; menu.setAttribute('role','menu'); menu.setAttribute('aria-label','Workspace'); menu.hidden=true;
  const temp=!!config.disposable_session132;
  const items=[
    {id:'log',label:'Operation log',run:()=>logBtn?.click()},
    {id:'prev',label:'Open a previous data folder…',run:()=>openPrevious?.call(btn,new Event('click'))},
    {id:'keep',label:'Keep this workspace',run:null,disabled:true,
      title:temp?'This workspace is deleted when you Quit. Keeping it needs a server endpoint that this build does not have yet.':'This workspace is already kept.'},
    {id:'about',label:'About IkkiTosen',run:about},
  ];
  for(const it of items){
    const b=document.createElement('button'); b.type='button'; b.setAttribute('role','menuitem'); b.dataset.item=it.id; b.textContent=it.label; if(it.title) b.title=it.title;
    if(it.disabled){ b.disabled=true; b.setAttribute('aria-disabled','true'); }
    b.onclick=()=>{ close(); it.run?.(); }; menu.append(b);
  }
  document.body.append(menu);
  function place(){ const r=btn.getBoundingClientRect(); menu.style.top=Math.round(r.bottom+4)+'px'; menu.style.right=Math.max(8,Math.round(innerWidth-r.right))+'px'; }
  function show(){ place(); menu.hidden=false; btn.setAttribute('aria-expanded','true'); menu.querySelector('button:not(:disabled)')?.focus(); }
  function close(restore=true){ if(menu.hidden) return; menu.hidden=true; btn.setAttribute('aria-expanded','false'); if(restore) btn.focus(); }
  btn.onclick=e=>{ e?.stopPropagation?.(); menu.hidden?show():close(); };
  document.addEventListener('pointerdown',e=>{ if(!menu.hidden&&!menu.contains(e.target)&&e.target!==btn) close(false); },true);
  window.addEventListener('resize',()=>{ if(!menu.hidden) place(); });
  menu.addEventListener('keydown',e=>{
    const live=[...menu.querySelectorAll('button:not(:disabled)')],i=live.indexOf(document.activeElement);
    if(e.key==='Escape'){ e.preventDefault(); close(); }
    else if(e.key==='ArrowDown'){ e.preventDefault(); live[(i+1)%live.length]?.focus(); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); live[(i-1+live.length)%live.length]?.focus(); }
    else if(e.key==='Tab'){ close(false); }
  });
}

function about(){
  const body=document.createElement('div');
  const p=Object.assign(document.createElement('p'),{className:'dlg-msg',textContent:`IkkiTosen ${config.version||''} · UI build ${config.ui_build||'unknown'}`});
  const q=Object.assign(document.createElement('p'),{className:'muted',textContent:'ShowGN and SomaTO run entirely on this computer. Licence and third-party notices are shipped with the package (LICENSE.txt, NOTICE.txt).'});
  const row=Object.assign(document.createElement('div'),{className:'row dlg-actions'});
  const ok=Object.assign(document.createElement('button'),{type:'button',textContent:'Close',className:'primary'}); ok.dataset.autofocus=''; ok.onclick=()=>document.getElementById('dialog')?.close();
  row.append(ok); body.append(p,q,row); openDialog('About IkkiTosen',body);
}

export function install(IKKI2){
  watchDpr(); backgroundPause(); netBand(IKKI2.net); workspaceMenu();
  IKKI2.e6={about};
}
