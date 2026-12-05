// Entry of the SomaTO E2 / E3 units (called from enhanceSomaTO143 for the lower part, and from the SomaTO constructor for the parts that need
// the objects created by analysis143.js).  Each install* is idempotent and wraps controller methods directly: the hook set (`ctrl.hooks`) does not
// exist while the constructor runs (shell.js attaches it afterwards), so E7 converts these wraps into hooks.
import {ensureUi} from './ui_state.js';
import {mountTimeline} from './timeline.js';
import {FrameSource} from './frames.js';
import {installDataView} from './data_view.js';
import {compactExtensionTools,installAnalysisDrafts} from './analysis_ui.js';
import {installWindowInfo} from './window.js';
import {installFeedback} from './feedback.js';
import {layerColor,paintSystemColors} from './color.js';
import {installDetailToggles,installDetailSplitter,installGraphSize} from './details.js';

export function installSomaE2(ctrl){
  ensureUi(ctrl);
  if(!ctrl.frameSource){                      // one frame source: cache + in-flight map + topology_id + batch look-ahead (replaces the get() closure of release138)
    ctrl.frameSource=new FrameSource(ctrl);
    const reload=ctrl.reload.bind(ctrl); ctrl.reload=async(...a)=>{ const r=await reload(...a); ctrl.frameSource.clear(); return r; };   // dt / t0 / selection may have changed
  }
  mountTimeline(ctrl);
  installDetailToggles(ctrl);
  installDetailSplitter(ctrl);
  installGraphSize(ctrl);
}

/** E3: needs the objects created by analysis143.js, so the SomaTO constructor calls it last */
export function installSomaE3(ctrl){
  ensureUi(ctrl);
  ctrl.layerColor127=(layer,index)=>layerColor(ctrl,layer,index);       // read by the worker.build wrapper of display127.js
  installDataView(ctrl);
  compactExtensionTools(ctrl.root);
  installAnalysisDrafts(ctrl);
  installWindowInfo(ctrl);
  installFeedback(ctrl);
  // the graph colours follow the System colours also after a result is (re)shown: analysis143.js sets the colours stored with the result, this runs after it
  const show=ctrl.showAnalysis?.bind(ctrl);
  if(show) ctrl.showAnalysis=(...a)=>{ const r=show(...a); paintSystemColors(ctrl); return r; };
}
