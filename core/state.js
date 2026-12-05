import {migrateSelections} from '../sequence/keys.js';
// State store (design 03 4.1): schema version, defaults (the one place), migrate (data-driven legacy table) and non-enumerable aliases.
// Stage 1: nothing here rewrites the old controllers.  `adopt(ctrl,app)` is what a later unit calls for a feature it has moved to the new keys.
export const SCHEMA=2;
const get=(o,p)=>p.split('.').reduce((a,k)=>a?.[k],o);
const set=(o,p,v)=>{ const ks=p.split('.'),last=ks.pop(); let a=o; for(const k of ks){ if(a[k]==null||typeof a[k]!=='object') a[k]={}; a=a[k]; } a[last]=v; };
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
export function defaults(app){
  const d={schema:SCHEMA,theme:'system',
    ui:{detail:{visible:{sequence:true,align:true,analysis:true},tab:'sequence',height:260},graph:{width:100,height:220},
        timeline:{collapsed:null,speed:1,stride:1,loop:true},sidebar:{tab:'data',open:true,analysisTab:'sequence'},
        analysisDock:{height:300,collapsed:true,bottomOpen:false},analysisView:{on:false,x:null,y:null},analysisDrafts:{},a11y:{}},
    align:{includeUnselected:false},sequence:{selectedSystems:null,hiddenRows:[]},data:{pending:{topologyPath:'',trajectoryPath:''}}};
  return structuredClone(d);          // app specific defaults are added by the controller for `app`
}
const A2=['showgn','somato'], S=['somato'], G=['showgn'];
const id=v=>v, bool=v=>!!v, arr=v=>Array.isArray(v)?v:null, union=vs=>[...new Set(vs.flat())];
union.all=true;      // receives the array of every legacy value present (the two spellings are merged)
const conv=(fn,vals)=>fn.all?fn(vals):fn(vals[0]);
/** [legacy keys (priority order), new path, apps, convert(legacy value) -> new value, invert?]  `inv` = the alias getter/setter negates (leftHidden138) */
export const LEGACY=[
  [['alignUnselected137','alignUnselected136'],'align.includeUnselected',A2,bool],
  [['sequenceSelected139'],'sequence.selectedSystems',A2,arr],
  [['sequenceVisible141'],'ui.detail.visible.sequence',S,v=>v!==false],
  [['alignResidueVisible141'],'ui.detail.visible.align',S,v=>v!==false],
  [['analysisPanelVisible144','analysisVisible144'],'ui.detail.visible.analysis',S,v=>v!==false],
  [['detailTab143'],'ui.detail.tab',S,v=>v==='timeline'?'sequence':v],
  [['detailHeight144'],'ui.detail.height',S,Number],
  [['topologyPath138'],'data.pending.topologyPath',S,String],
  [['trajectoryPath138'],'data.pending.trajectoryPath',S,String],
  [['sequenceSort111'],'sequence.sortAnalysis',G,id],
  [['sequenceSort113'],'sequence.sort',G,id],
  [['sequenceView132'],'sequence.view',G,id],[['sequencePanel121'],'sequence.panel',G,id],[['sequencePage121'],'sequence.page',G,id],
  [['sequenceTargetMode121'],'sequence.targetMode',G,id],[['sequenceTargets121'],'sequence.targets',G,id],[['sequenceAxes121'],'sequence.axes',G,id],
  [['sequenceReference113'],'sequence.reference',G,id],[['sequenceAnalysisScope111'],'sequence.analysisScope',G,id],
  [['sequenceAnalysisGroup111'],'sequence.analysisGroup',G,id],[['sequenceTemplates127'],'sequence.templates',G,id],[['sequenceAnchor121'],'sequence.anchor',G,id],
  [['analysisDomains121'],'analysis.domains',G,id],[['analysisHeight121'],'ui.analysisDock.height',G,Number],[['analysisCollapsed114'],'ui.analysisDock.collapsed',G,bool],
  [['analysisBottom141'],'ui.analysisDock.bottomOpen',G,bool],[['analysisView141'],'ui.analysisView.on',G,bool],[['analysisX141'],'ui.analysisView.x',G,id],
  [['analysisY141'],'ui.analysisView.y',G,id],[['analysisInspector121'],'ui.sidebar.analysisTab',G,id],[['analysisContext141'],'analysis.context',G,id],[['analysisKind143'],'analysis.kind',G,id],
  [['sidebarTab121'],'ui.sidebar.tab',G,id],[['inspectorOpen124'],'ui.sidebar.open',G,bool],
  [['leftHidden138'],'ui.sidebar.open',S,v=>!v,true],
  [['galleryLayout117'],'gallery.layout',G,id],[['galleryStart114'],'gallery.start',G,id],[['gallerySize114'],'gallery.size',G,id],[['galleryAxes117'],'gallery.axes',G,id],
  [['largeGalleryFocus115'],'gallery.largeFocus',G,id],[['modelOpacity114'],'gallery.modelOpacity',G,id],
  [['displayLayers127'],'display.layers',G,id],[['baseVisible127'],'display.baseVisible',G,id],[['heatPalette132'],'display.heatPalette',G,id],
  [['displayDomain132'],'display.domain',G,id],[['residueColorSync139'],'display.residueColorSync',G,id],
  [['focusColumns113'],'sequence.focusColumns',G,id],[['structureAxesRight133'],'analysis.structureAxesRight',G,id],[['esmSpace140'],'esm.space',G,id],
  [['hiddenChains121'],'sequence.hiddenChains',A2,id],[['poreVisible121'],'pore.visible',G,id],[['poreAnalysis121'],'pore.analysis',G,id],
  [['importOptions121'],'import.options',G,id],[['alignTargets121'],'align.targets',A2,id],
  [['hiddenSequenceRows139','hiddenSequenceRows'],'sequence.hiddenRows',A2,union],
  [['somaPlotSettings143','showgnPlotSettings143'],'plot.settings',A2,id],
];
/** legacy keys that are dropped (Top3 removed; derived values) */
export const DROP=['candidateSelections141','sequenceSelectAll139','sequenceSelectEnabled143','sequenceSelectionTouched139','analysisRows141'];
const merge=(d,s)=>{ for(const k of Object.keys(s)){ if(isObj(s[k])&&isObj(d[k])) d[k]=merge(d[k],s[k]); else d[k]=s[k]; } return d; };
/** pure: raw saved state -> {state, report}.  Idempotent (a second pass moves nothing); unknown keys are kept. */
export function migrate(raw,app){
  const s=isObj(raw)?structuredClone(raw):{};
  const report={from:s.schema??1,moved:[],dropped:[]};
  const out=merge(defaults(app),s);
  for(const [olds,path,apps,fn] of LEGACY){
    if(!apps.includes(app)) continue;
    const key=olds.find(k=>k in s); if(key===undefined) continue;
    // a value already stored under the new path wins; the legacy value is only used when the new path is absent from the saved state
    if(get(s,path)===undefined) set(out,path,conv(fn,olds.filter(k=>k in s).map(k=>s[k])));
    report.moved.push(`${key}→${path}`);
    for(const k of olds) delete out[k];
  }
  if(app==='somato'&&'sequenceSelectAll139' in s&&s.sequenceSelectAll139===true) set(out,'sequence.selectedSystems',null);
  migrateSelections(out);   // E4: 'undefined:12' / ':12' -> '_:12'
  for(const k of DROP) if(k in out){ delete out[k]; report.dropped.push(k); }
  out.schema=SCHEMA; return {state:out,report};
}
/** Old code keeps reading/writing legacy keys: make them non-enumerable views of the new paths (not serialised by {...s}). */
export function installAliases(s,app){
  for(const [olds,path,apps,fn,inv] of LEGACY){
    if(app&&!apps.includes(app)) continue;
    for(const k of olds){ if(Object.getOwnPropertyDescriptor(s,k)) continue;
      Object.defineProperty(s,k,{configurable:true,enumerable:false,get:()=>{ const v=get(s,path); return inv?(v===undefined?undefined:!v):v; },set:v=>set(s,path,conv(fn,[v]))}); }
  }
  return s;
}
/** For a live controller state: fold legacy own properties (constructor defaults included) into the new paths, then alias them.
 *  A value already present under the new path wins.  Called per feature by the unit that moves it (stage 2); not called by E1. */
export function adopt(s,app){
  for(const [olds,path,apps,fn] of LEGACY){
    if(!apps.includes(app)) continue;
    const own=olds.filter(k=>Object.getOwnPropertyDescriptor(s,k)?.enumerable);
    if(own.length&&get(s,path)===undefined) set(s,path,conv(fn,own.map(k=>s[k])));
    for(const k of own) delete s[k];
  }
  for(const k of DROP) delete s[k];
  s.schema=SCHEMA; return installAliases(s,app);
}
export const _paths={get,set};
