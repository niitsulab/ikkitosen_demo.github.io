// SomaTO UI state (design 03 3.1 / 4.1): the new `s.ui.*` paths for the parts E2/E3 own, with the legacy keys kept as non-enumerable aliases so
// code that has not been rewritten yet (release141/142 `applySomaVisibility142`, ...) still reads and writes the same values.
// Only the rows listed in OWNED are touched: core/state.js `adopt()` would also drop keys that E4 still uses (sequenceSelectEnabled143).
import {LEGACY,defaults,_paths} from '../core/state.js';
import {prefs} from '../core/prefs.js';
const {get,set}=_paths;
const OWNED=['ui.detail.visible.sequence','ui.detail.visible.align','ui.detail.visible.analysis','ui.detail.tab','ui.detail.height'];
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const merge=(d,s)=>{ for(const k of Object.keys(s||{})){ if(isObj(s[k])&&isObj(d[k])) d[k]=merge(d[k],s[k]); else d[k]=s[k]; } return d; };

/** Fold legacy own properties into s.ui.*, apply the cross-workspace UI prefs, fill defaults, install aliases.  Idempotent. */
export function ensureUi(ctrl){
  const s=ctrl.s;
  if(s.__uiReady) return s.ui;
  const rows=LEGACY.filter(r=>r[2].includes('somato')&&OWNED.includes(r[1]));
  for(const [olds,path,,fn] of rows){
    const own=olds.filter(k=>Object.getOwnPropertyDescriptor(s,k)?.enumerable);
    if(own.length&&get(s,path)===undefined) set(s,path,fn(s[own[0]]));
    for(const k of own) delete s[k];
  }
  try{ prefs.applyDefaults(s); }catch{}                       // value stored in this workspace wins, then the browser/user preference, then the default
  s.ui=merge(defaults('somato').ui,s.ui||{});
  for(const [olds,path,,fn] of rows){
    for(const k of olds){ if(Object.getOwnPropertyDescriptor(s,k)) continue;
      Object.defineProperty(s,k,{configurable:true,enumerable:false,get:()=>get(s,path),set:v=>set(s,path,fn(v))}); }
  }
  if(s.ui.detail.tab==='timeline') s.ui.detail.tab='sequence';
  Object.defineProperty(s,'__uiReady',{value:true,enumerable:false});
  return s.ui;
}
/** remember a UI value for new workspaces too (localStorage + /api/ui-prefs); never throws */
export function remember(path,value){ try{ prefs.set(path,value); }catch{} }
export const clamp=(v,a,b,d)=>{ v=Number(v); return Number.isFinite(v)?Math.min(b,Math.max(a,v)):d; };
