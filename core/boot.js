// Stage E boot: installs the new foundation LAST (design 03 4.4 stage 1).  Old code is not rewritten; later units add their module to UNITS below
// (one line each, this file and index.html are edited by E1 only).
import {notify} from './notify.js';
import * as dialogs from './dialogs.js';
import {undo} from './undo.js';
import * as keys from './keys.js';
import * as theme from './theme.js';
import {prefs} from './prefs.js';
import * as state from './state.js';
import {createHooks,installLifecycle} from './hooks.js';
import * as ui from './ui.js';
import * as net from './net.js';
import {checkBrowser} from './browser_check.js';
import * as apiClient from './api.js';

/** Extra modules loaded after the foundation (stage E2-E6 units append their entry file here).  Each may export `install(IKKI2)`. */
export const UNITS=[
  './../showgn/index.js',      // E5 (ShowGN: axis bar, ESM state, import dialog/report, columns, Send to SomaTO)
  '../somato/keys.js',   // E2: Timeline keyboard (Space, arrows, Home / End)
  './fs_entries.js',     // v2.0.1: server-side file browser entries (Open on server…)
  './e6.js',             // E6: DPR redraw, background-tab pause, connection band, Workspace menu / About
];

export const IKKI2={notify,dialogs,undo,keys,theme,prefs,state,createHooks,installLifecycle,ui,net:net.net,api:apiClient,checkBrowser,units:{}};
globalThis.IKKI2=IKKI2;
IKKI2.browser=checkBrowser();

dialogs.installDialogA11y();
ui.installChrome();
keys.bind({keys:'?',scope:'all',label:'Keyboard shortcuts',run:()=>dialogs.shortcuts(keys.list())});
keys.bind({keys:'Mod+z',scope:'all',label:'Undo',run:()=>undo.undo()});
keys.bind({keys:'Mod+Shift+z',scope:'all',label:'Redo',run:()=>undo.redo()});
keys.installKeys(()=>globalThis.IKKI?.controller,()=>{ const m=globalThis.IKKI?.module; return m==='showgun'?'showgn':m||'all'; });
if(IKKI2.browser.missing.length) notify.error('This browser lacks: '+IKKI2.browser.missing.join(', ')+'. Use a current Firefox, Chrome or Edge.',{key:'browser-missing'});
for(const w of IKKI2.browser.warnings) console.info('[browser]',w);
net.net.start();

for(const u of UNITS){ try{ const m=await import(u); await m.install?.(IKKI2); IKKI2.units[u]=m; }catch(e){ console.error('[boot] unit failed',u,e); notify.error(`UI part "${u}" failed to load: ${e.message}`,{key:'unit:'+u,details:e.stack}); } }
document.documentElement.dataset.ikkiBoot='1';
