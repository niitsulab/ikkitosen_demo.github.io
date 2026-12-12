// Stage E5 entry (design 03 10.2 row E5).  Loaded by core/boot.js UNITS.  Every piece is an addition to the existing ShowGUN controller:
// no old function is rewritten (the few edits of old files are listed in docs/STAGE_E5_REPORT.md).
// The shell (shell.js) creates the controller, then assigns `controller.hooks`, then calls `controller.init()`.  We catch that assignment on the
// prototype, so no E1-owned file has to change: DOM is built (constructor done), init has not run yet -> we wrap init and enhance after it.
import {ShowGUN} from '../showgun.js?v=7&r=2';
import {notify} from '../core/notify.js';
import {installAxisBar} from '../plot/axis_bar.js';
import {installEsm} from './esm.js';
import {installAddAnalysis} from './add_analysis.js';
import {installHandoff} from './handoff.js';
import {installClear} from './clear.js';
import {installImport} from './import.js';
import {installColumns} from './columns.js';
import {installDataTidy} from './tidy.js';
import {installAnalysisCount} from './analysis_count.js';

function enhance(ctrl,pre){
  const step=(name,fn)=>{ try{ const r=fn(); if(r?.catch) r.catch(e=>{ console.error('[showgn]',name,e); notify.error(`ShowGN part "${name}" failed: ${e.message}`,{key:'e5:'+name,details:e.stack}); }); }catch(e){ console.error('[showgn]',name,e); notify.error(`ShowGN part "${name}" failed: ${e.message}`,{key:'e5:'+name,details:e.stack}); } };
  ctrl.root.dataset.app='showgn';
  step('tidy',()=>installDataTidy(ctrl));
  step('clear',()=>installClear(ctrl));
  step('handoff',()=>installHandoff(ctrl));
  step('import',()=>installImport(ctrl));
  step('columns',()=>installColumns(ctrl,pre));
  step('esm',()=>installEsm(ctrl));
  step('add-analysis',()=>installAddAnalysis(ctrl));
  step('analysis-count',()=>installAnalysisCount(ctrl));
  step('axis-bar',()=>{
    const left=document.getElementById('plotTools'); if(left&&ctrl.plot) installAxisBar(ctrl.plot,left,{name:'left',persist:st=>{ ctrl.s.showgnPlotSettings143={...st}; ctrl.changed(); }});
    const rt=ctrl.root.querySelector('.structure-plot-tools133'); if(rt&&ctrl.structurePlotRight133){
      const key='axisRight143'; try{ if(ctrl.s[key]) ctrl.structurePlotRight133.configure(ctrl.s[key]); }catch{}
      installAxisBar(ctrl.structurePlotRight133,rt,{name:'right',persist:st=>{ ctrl.s[key]={...st}; ctrl.changed(); }});
    }
  });
}
export function install(){
  const desc=Object.getOwnPropertyDescriptor(ShowGUN.prototype,'hooks'); if(desc?.set) return;
  Object.defineProperty(ShowGUN.prototype,'hooks',{configurable:true,
    get(){ return undefined; },
    set(v){
      Object.defineProperty(this,'hooks',{value:v,writable:true,configurable:true,enumerable:false});
      const ctrl=this, s=ctrl.s, pre={axes:[...(s.axes||[])],right:[...(s.structureAxesRight133||[])]};
      const init0=ctrl.init.bind(ctrl);
      ctrl.init=async(...a)=>{ const out=await init0(...a); enhance(ctrl,pre); return out; };
    }});
}
