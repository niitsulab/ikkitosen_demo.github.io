import {ask} from './core/dialogs.js';import {installAriaSync101} from './core/aria_sync101.js';
import {installFontScale} from './core/fontscale.js';
import {installLipidNotice,installVideoExportNotice} from './core/lipid_notice.js';
import {installConsole127} from './console127.js';
import {operationLog121,operationCapture121,previousBrowser121} from './shell121.js';
import {preferences120} from './storage120.js';
import {mountLauncher,mountReturnOpening,waitOpeningDeadline,OPENING_DELAY_MS,transitionStill,finishTransition} from './launcher121.js';
import {$,esc,api,setConfig,config,toast,status,bootAuth,savedText} from './common.js';
import {ShowGUN} from './showgun.js?v=7&r=3';import {SomaTO} from './somato.js?v=62&r=3';
import * as v2theme from './core/theme.js';import {prefs} from './core/prefs.js';import {notify} from './core/notify.js';import * as v2ui from './core/ui.js';import {createHooks} from './core/hooks.js';   // E1: new foundation, added last

let product='IkkiTosen',launcherImage=false,launcherSrc='/api/launcher-image';
let launcherController=null,pendingDemoState=null;
installAriaSync101();installFontScale();installLipidNotice();installVideoExportNotice();document.getElementById('dialogClose')?.addEventListener('click',()=>document.getElementById('dialog').close());   // was an inline onclick: blocked by the Content-Security-Policy (B-22)
let controller=null,current='home',revision=0,homeState={theme:'dark'},saveTimer=null,saveQueue=Promise.resolve(),transitioning=false;
const clientId115=(globalThis.crypto?.randomUUID?.()||('browser-'+Math.random().toString(36).slice(2)));let heartbeat115=null;
function renderHome(settled=false){
 controller=null;document.body.classList.add('launcher-home');$('brandName').textContent='IkkiTosen';$('brandSubtitle').textContent='MOLECULAR WORKBENCH';document.title='IkkiTosen';
 launcherController?.dispose();launcherController=mountLauncher($('app'),launcherSrc,switchTo,{settled});
 $('workspaceTitle').textContent='Choose your workspace';$('switchButton').hidden=true;$('resourceStatus').textContent='';status('Choose ShowGN or SomaTO.');applyTheme();
}
function showSwitchTransition(target){if(product!=='IkkiTosen'||target==='home')return null;return transitionStill(target,launcherSrc)}
function finishSwitchTransition(o){finishTransition(o)}

function moduleLoading124(target){
 document.getElementById('moduleLoading124')?.remove();let host=document.createElement('div');host.id='moduleLoading124';host.className='module-loading124';document.body.append(host);
 const name=target==='showgun'?'ShowGN':target==='somato'?'SomaTO':'IkkiTosen';host.innerHTML=`<div class="module-loading-card124"><b>Loading ${name}…</b><small>Restoring view, selection and local analysis state</small><div class="module-loading-line124"></div></div>`;requestAnimationFrame(()=>host.classList.add('active'));return {host,start:performance.now()};
}
async function closeModuleLoading124(x){if(!x)return;const wait=0;if(wait)await new Promise(r=>setTimeout(r,wait));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));x.host.classList.remove('active');setTimeout(()=>x.host?.remove(),180);}
function setModeChrome(target){document.body.classList.toggle('mode-showgun',target==='showgun');document.body.classList.toggle('mode-somato',target==='somato');if(target==='home'){document.body.classList.remove('mode-showgun','mode-somato');return}const b=$('switchButton');if(b){b.classList.toggle('switch-to-soma107',target==='showgun');b.classList.toggle('switch-to-showgun107',target==='somato');b.innerHTML=target==='showgun'?'<span class="switch-icon107">⇄</span> SomaTO':'<span class="switch-icon107">⇄</span> ShowGN';b.setAttribute('aria-label',target==='showgun'?'Switch to SomaTO':'Switch to ShowGN');b.title=b.getAttribute('aria-label');}}
function state(){return controller?controller.serialize():pendingDemoState??homeState}
function applyTheme(){const eff=v2theme.apply();controller?.setTheme(eff);}   // E1: the preference (System / Light / Dark) lives in core/prefs, not in the module state
function scheduleSave(){if(transitioning)return;v2ui.setSaveBadge('dirty');clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveNow().catch(()=>{}),650)}   // saveNow reports failures itself (error notification, never auto-dismissed)
function saveNow(){clearTimeout(saveTimer);const module=current;saveQueue=saveQueue.catch(()=>{}).then(async()=>{if(module!==current||transitioning)return;v2ui.setSaveBadge('saving');try{const result=await api('/api/session/'+module,{state:state(),revision});revision=result.revision;v2ui.setSaveBadge('saved');prefs.flush()}catch(e){v2ui.setSaveBadge('failed');const conflict=/revision/i.test(e.message);notify.error(conflict?'Another window saved newer state. Reload to continue.':'Save failed: '+e.message,{key:'save-failed',action:conflict?{label:'Reload',run:()=>location.reload()}:{label:'Retry',run:()=>saveNow().catch(()=>{})}});throw e}});return saveQueue;}
const retained126=new Map();
function park126(c){
 if(!c)return;c.pause();c.suspended126=true;c.closed=true;
 if(c.viewer){c.viewer.closed=true;cancelAnimationFrame(c.viewer.raf);c.viewer.scheduled=false;}
 c.root.remove();
}
function resume126(c){
 c.closed=false;c.suspended126=false;if(c.viewer){c.viewer.closed=false;c.viewer.scheduled=false;}
 $('app').replaceChildren(c.root);c.viewer?.request();if(c.s.sequenceActive)c.sequenceGrid113?.draw();c.plot?.draw();c.analysisPlot?.draw();if(c.s.analysisDomains121?.sequence)c.suite120?.redraw126();c.gallery127?.refresh();if(c.largeGallery115&&!c.s.sequenceActive&&c.s.mode==='gallery'&&!c.largeGallery115.wrap.hidden)c.largeGallery115.show();
}
async function switchTo(target){
 if(transitioning||(target===current&&(!controller||!controller.closed)))return;
 if(controller?.movieRunning||controller?.exporting127){toast('Finish or cancel the active export before switching.');return;}
 let loading=null,opening=null,openingDeadline=null,returnAfterConfirm=false;transitioning=true;
 const beginOpening=()=>{
  if(product!=='IkkiTosen')return;
  if(current==='home'&&launcherController&&target!=='home')opening=launcherController.begin(target);
  else if(target==='home'&&current!=='home')opening=mountReturnOpening(current);
  if(opening)openingDeadline=performance.now()+OPENING_DELAY_MS;
 };
 beginOpening();if(!opening&&target!=='home')loading=moduleLoading124(target);$('switchButton').setAttribute('aria-busy','true');clearTimeout(saveTimer);
 let switchingFrom=current;
 try{
  controller?.pause();if(controller?.pending)await controller.pending;
  await saveQueue.catch(()=>{});
  const server=await api('/api/status');
  if(server.busy){if(opening){opening.cancel();opening=null;openingDeadline=null;}if(!(await ask('Cancel the active compute task before switching?',{title:'Compute task running',confirm:'Cancel task and switch',cancel:'Keep running'})))return;await api('/api/jobs/cancel',{});beginOpening();}
  const oldState=state();
  if(openingDeadline!==null)await waitOpeningDeadline(openingDeadline);
  if(target!=='home'&&!loading)loading=moduleLoading124(target);
  let result=await api('/api/switch',{current,target,state:oldState,revision});
  if(controller){retained126.set(current,controller);park126(controller);}controller=null;
  launcherController?.dispose();launcherController=null;
  current=target;revision=result.session.revision;pendingDemoState=null;
  if(target==='home'){
   homeState={theme:document.body.dataset.theme||'dark',...result.session.state};renderHome(true);setModeChrome('home');
  }else{
   document.body.classList.remove('launcher-home');setModeChrome(target);
   // Arrive at the selected workspace on the actual 2.5-second switch. A
   // first entry still requires the original demo data confirmation before
   // any controller is constructed or dataset is applied to the workspace.
   if(switchingFrom==='home'&&opening&&typeof window.IKKI_DEMO_CONFIRM_LOAD==='function'){
    pendingDemoState=result.session.state||{};
    const arrive=()=>{const name=target==='showgun'?'ShowGN':'SomaTO';$('brandName').textContent=name;$('brandSubtitle').textContent='IKKITOSEN / MOLECULAR WORKBENCH';$('workspaceTitle').textContent=name+' / Demo data';$('switchButton').hidden=false;document.title='IkkiTosen / '+name;history.replaceState(null,'',window.location.href.split('#')[0]+'#'+target);const h=document.createElement('div');h.className='home';h.dataset.demoAwaitingConfirmation='true';const t=document.createElement('h1');t.textContent=name;const p=document.createElement('p');p.textContent='Review the demo dataset and confirm Load to open the workbench.';h.append(t,p);$('app').replaceChildren(h);status('Waiting for demo data confirmation.');};
    arrive();if(loading){await closeModuleLoading124(loading);loading=null;}
    const choice=await window.IKKI_DEMO_CONFIRM_LOAD(target);
    if(!choice){returnAfterConfirm=true;return;}
    if(choice!==target){result=await api('/api/switch',{current,target:choice,state:pendingDemoState,revision});target=choice;current=target;revision=result.session.revision;pendingDemoState=result.session.state||{};setModeChrome(target);arrive();}
    pendingDemoState=null;
   }
   const name=target==='showgun'?'ShowGN':'SomaTO';
   $('workspaceTitle').textContent=target==='showgun'?'ShowGN / Protein design overview':'SomaTO / Molecular trajectories';
   $('switchButton').hidden=product!=='IkkiTosen';$('brandName').textContent=name;
   $('brandSubtitle').textContent=product==='IkkiTosen'?'IKKITOSEN / MOLECULAR WORKBENCH':name==='ShowGN'?'PROTEIN DESIGN WORKBENCH':'MOLECULAR TRAJECTORIES';
   document.title=product==='IkkiTosen'?'IkkiTosen / '+name:product;
   const cached=retained126.get(target);
   if(cached){controller=cached;resume126(controller);applyTheme();}
   else{
    const host=document.createElement('div');host.className='module-host126';$('app').replaceChildren(host);
    controller=new (target==='showgun'?ShowGUN:SomaTO)(host,result.session.state||{},scheduleSave);
    controller.hooks=createHooks(controller);applyTheme();await controller.init();retained126.set(target,controller);
   }
   status(name+' ready.');
  }
  history.replaceState(null,'',window.location.href.split('#')[0]+'#'+target);v2ui.setSaveBadge('saved');
 }catch(e){
  console.error("Workspace transition failed",e.stack||e);
  // Never strand the application behind disabled Home buttons after a failed init.
  toast(e.message);status('Workspace could not open: '+e.message);
  if(controller&&!retained126.has(current)){try{controller.dispose()}catch{}}
  controller=null;current='home';pendingDemoState=null;
  try{const s=await api('/api/session/home');revision=s.revision;homeState={theme:'dark',...s.state};}catch{}
  renderHome();setModeChrome('home');
 }finally{if(opening){opening.finish();if(current===switchingFrom)opening.cancel();}transitioning=false;$('switchButton').removeAttribute('aria-busy');await closeModuleLoading124(loading);if(returnAfterConfirm)queueMicrotask(()=>switchTo('home'));}
}
$('homeButton').onclick=()=>{if(product==='IkkiTosen')switchTo('home')};$('switchButton').onclick=()=>switchTo(current==='showgun'?'somato':'showgun');$('themeButton').onclick=()=>{v2theme.cycle();if(!controller)homeState.theme=v2theme.effective();applyTheme();scheduleSave()};
async function showLog115(){return operationLog121()}
async function restorePrev115(){
 if(transitioning||controller?.running||controller?.movieRunning){toast('Wait for active work to finish first.');return;}
 return previousBrowser121({save:saveNow,options:()=>controller?.getLoadOptions121?.()||{},beforeReset:async()=>{await saveNow();transitioning=true;clearTimeout(saveTimer);controller?.pause();if(controller?.pending)await controller.pending;},failed:()=>{transitioning=false;},done:()=>{preferences120.setItem('ikki-prev-module115',product==='SomaTO'?'somato':'showgun');location.reload();}});
}
async function quit115(){if(!(await ask(config.disposable_session132?'Quit the application? Imported copies, indexes and temporary analyses in this disposable session will be deleted. Original input files and exported files are kept. Export anything you need before quitting.':'Quit the application? Your workspace is kept and will be reopened next time.',{title:'Quit IkkiTosen',confirm:'Quit',danger:!!config.disposable_session132})))return;try{await saveNow().catch(()=>{});try{await api('/api/quit',{module:current,state:state(),revision});}catch(e){const msg=String(e&&e.message||e);if(!/could not be saved/i.test(msg))throw e;if(!(await ask(msg+'\n\nQuit anyway and discard the unsaved state?',{title:'Save failed',confirm:'Quit and discard',danger:true})))return;await api('/api/quit',{module:current,state:state(),revision,discard_unsaved:true});}status('IkkiTosen stopped. You may close this page.');$('app').innerHTML='<div class="home"><h1>IkkiTosen stopped</h1><p>Session resources were released. Disposable import copies and caches were removed; input files and exports were not deleted.</p></div>';for(const c of new Set([...retained126.values(),controller].filter(Boolean))){try{c.closed=false;c.viewer.closed=false;c.dispose();}catch{}}retained126.clear();controller=null;clearInterval(heartbeat115);}catch(e){toast(e.message)}}
installConsole127({controller:()=>controller,module:()=>current,switchTo,theme:t=>{v2theme.setPreference(t);applyTheme();scheduleSave();}});
operationCapture121(()=>current);
$('logButton115').textContent='Operation log';$('prevStateButton115').title='Open a previous data folder after confirmation';
$('logButton115').onclick=()=>showLog115().catch(e=>toast(e.message));$('prevStateButton115').onclick=()=>restorePrev115().catch(e=>toast(e.message));$('quitButton115').onclick=()=>quit115();
function startHeartbeat115(){clearInterval(heartbeat115);const ping=()=>api('/api/client/ping',{client_id:clientId115,module:current}).catch(()=>{});ping();heartbeat115=setInterval(ping,8000);}
window.addEventListener('beforeunload',e=>{if(controller?.movieRunning){e.preventDefault();e.returnValue='Rendering is in progress.'}if(!transitioning){try{api('/api/session/'+current,{state:state(),revision},{keepalive:true}).catch(()=>{});api('/api/client/close',{client_id:clientId115,module:current},{keepalive:true}).catch(()=>{})}catch{}}});
window.IKKI={get controller(){return controller},get module(){return current},switchTo,save:saveNow,get transitioning(){return transitioning},get launcher(){return launcherController}};
prefs.load();v2theme.onThemeChange(eff=>controller?.setTheme(eff));
try{await bootAuth();const cfg=await api('/api/config');setConfig(cfg);v2ui.setConfig(cfg);await prefs.loadRemote(api);applyTheme();v2ui.installChrome();product=cfg.product||'IkkiTosen';launcherImage=cfg.launcher_image;launcherSrc='/api/launcher-image?build='+encodeURIComponent(cfg.version||'');document.title=product;const session=await api('/api/session/home');revision=session.revision;homeState={theme:'dark',...session.state};const prevModule=preferences120.getItem('ikki-prev-module115');if(prevModule)preferences120.removeItem('ikki-prev-module115');if(cfg.startup&&cfg.startup!=='home')await switchTo(cfg.startup);else if(prevModule&&['showgun','somato'].includes(prevModule))await switchTo(prevModule);else renderHome();startHeartbeat115();}catch(e){launcherController?.dispose();launcherController=null;document.body.classList.remove('launcher-home');$('app').innerHTML='<div class="home"><h1>Unable to connect</h1><p>'+esc(e.message)+'</p><p>Start IkkiTosen with its launcher and open the link it prints (the link works once).</p></div>';toast(e.message)}
