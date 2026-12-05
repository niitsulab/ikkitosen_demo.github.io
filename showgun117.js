/* 1.0.17: arbitrary XYZ-axis layouts for the ShowGUN 3D Gallery.
   Analysis outputs (PCA/RMSD/custom Python metrics) and catalog scores can be
   mapped to X/Y/Z without recomputing the analysis. */
import {$,esc,toast} from './common.js';
import {label} from './plot.js';

const BASE_KEYS117=['ranking_score','mean_plddt','ptm','iptm'];
const EXCLUDE_KEYS117=new Set(['atoms','residues','id','name']);
const num117=v=>v!==null&&v!==''&&Number.isFinite(Number(v))?Number(v):NaN;

function pcRank117(k){const m=/^pc(\d+)$/i.exec(k);return m?+m[1]:Infinity;}
function orderedKeys117(keys){
 return [...keys].sort((a,b)=>{
  const pa=pcRank117(a),pb=pcRank117(b);if(pa!==pb)return pa-pb;
  const pref=['rmsd','fit_rmsd','cluster',...BASE_KEYS117];
  const ia=pref.indexOf(a),ib=pref.indexOf(b);if(ia!==ib)return (ia<0?999:ia)-(ib<0?999:ib);
  return String(a).localeCompare(String(b),undefined,{numeric:true,sensitivity:'base'});
 });
}

/** Pure O(N) axis layout helper. Input rows must already contain analysis fields. */
export function analysisLayout117(rows,axes){
 const keys=(axes||[]).slice(0,3);if(keys.length!==3)return {rows:[],positions:new Map(),stats:[],keys,valid:false,error:'Choose X, Y and Z axes.'};
 const stats=keys.map(key=>({key,lo:Infinity,hi:-Infinity,count:0}));
 for(const row of rows||[]){for(let j=0;j<3;j++){const v=num117(row?.[keys[j]]);if(Number.isFinite(v)){const s=stats[j];if(v<s.lo)s.lo=v;if(v>s.hi)s.hi=v;s.count++;}}}
 if(stats.some(s=>!s.count))return {rows:[],positions:new Map(),stats,keys,valid:false,error:'One or more selected axes contain no numeric values.'};
 const validRows=[],positions=new Map();
 for(const row of rows||[]){const vals=keys.map(k=>num117(row?.[k]));if(!vals.every(Number.isFinite))continue;const p=vals.map((v,j)=>{const s=stats[j],span=s.hi-s.lo;return span>1e-12?2*(v-s.lo)/span-1:0;});validRows.push(row);positions.set(row.id,p);}
 return {rows:validRows,positions,stats,keys,valid:validRows.length>0,error:validRows.length?'':'No structures have numeric values on all three selected axes.'};
}

function availableKeys117(ctrl){
 const keys=new Set();
 for(const r of ctrl.rows||[])for(const [k,v] of Object.entries(r||{}))if(!EXCLUDE_KEYS117.has(k)&&Number.isFinite(num117(v)))keys.add(k);
 for(const ex of ctrl.extra?.values?.()||[])for(const [k,v] of Object.entries(ex||{}))if(!EXCLUDE_KEYS117.has(k)&&Number.isFinite(num117(v)))keys.add(k);
 return orderedKeys117(keys);
}
function resultKeys117(ctrl,r,kind){
 const out=[];
 if(kind==='pca'){
  const n=Math.max(0,...(r.records||[]).map(x=>Array.isArray(x.pc)?x.pc.length:0),Number(r.n_components)||0);
  for(let i=1;i<=Math.min(n,3);i++)out.push('pc'+i);
 }else if(kind==='rmsd')out.push('rmsd','fit_rmsd');
 if(r.values){for(const vals of Object.values(r.values)){for(const [k,v] of Object.entries(vals||{}))if(Number.isFinite(num117(v))&&!EXCLUDE_KEYS117.has(k))out.push(k);break;}}
 for(const k of availableKeys117(ctrl))out.push(k);
 return [...new Set(out)].slice(0,3);
}
function fmt117(v){if(!Number.isFinite(v))return 'N/A';const a=Math.abs(v);return (a>=1000||a>0&&a<.001)?v.toExponential(2):v.toFixed(a>=100?1:a>=10?2:3);}

export function enhanceShowGUN117(ctrl){
 ctrl.s.galleryLayout117=ctrl.s.galleryLayout117==='axes'?'axes':'native';
 ctrl.s.galleryAxes117=Array.isArray(ctrl.s.galleryAxes117)?ctrl.s.galleryAxes117.slice(0,3):['pc1','pc2','pc3'];
 const viewport=ctrl.root.querySelector('.viewport');
 const panel=document.createElement('div');panel.id='galleryAxes117';panel.className='gallery-axes117';panel.innerHTML=`
  <div class="gallery-space-title117"><span class="gallery-space-mark117"></span><div><small>SHOWGUN</small><b>DATA SPACE</b></div><span id="galleryAxisStatus117">STRUCTURES</span></div>
  <div class="gallery-layout-buttons117"><button id="galleryNative117"><span>Structure cloud</span><small>molecular gallery</small></button><button id="galleryXYZ117"><span>Analysis space</span><small>map three metrics</small></button></div>
  <div class="gallery-axis-grid117">
   <label data-axis="x"><i></i><span>X</span><select id="galleryX117"></select></label>
   <label data-axis="y"><i></i><span>Y</span><select id="galleryY117"></select></label>
   <label data-axis="z"><i></i><span>Z</span><select id="galleryZ117"></select></label>
  </div>
  <small id="galleryAxisRanges117">Run PCA, RMSD or another analysis, then place any numeric variables in the 3D data space.</small>`;
 viewport.append(panel);
 const selects=[$('galleryX117'),$('galleryY117'),$('galleryZ117')];

 ctrl.galleryMetricKeys117=()=>availableKeys117(ctrl);
 ctrl.refreshGalleryAxisUI117=()=>{
  if(ctrl.closed)return;const keys=availableKeys117(ctrl),axes=ctrl.s.galleryAxes117||[];
  while(axes.length<3){const k=keys.find(x=>!axes.includes(x));if(!k)break;axes.push(k);}
  for(let i=0;i<3;i++)if(!keys.includes(axes[i]))axes[i]=keys.find(k=>!axes.includes(k))||keys[0]||'';
  ctrl.s.galleryAxes117=axes.slice(0,3);
  selects.forEach((sel,i)=>{const current=ctrl.s.galleryAxes117[i]||'';sel.innerHTML=keys.map(k=>`<option value="${esc(k)}">${esc(label(k))}</option>`).join('');sel.value=current;sel.disabled=!keys.length;});
  const axisMode=ctrl.s.galleryLayout117==='axes';panel.hidden=ctrl.s.mode!=='gallery'||!!ctrl.s.sequenceActive;$('galleryNative117').classList.toggle('active',!axisMode);$('galleryXYZ117').classList.toggle('active',axisMode);panel.classList.toggle('axis-active117',axisMode);
  $('galleryAxisStatus117').textContent=axisMode?'ANALYSIS SPACE':'STRUCTURES';
 };
 ctrl.galleryAxisSpec117=rows=>{
  ctrl.refreshGalleryAxisUI117();if(ctrl.s.galleryLayout117!=='axes')return null;
  const layout=analysisLayout117(rows,ctrl.s.galleryAxes117);ctrl.lastGalleryAxis117=layout;
  const range=$('galleryAxisRanges117');if(layout.stats.length===3&&layout.stats.every(s=>s.count))range.textContent=layout.stats.map((s,i)=>`${'XYZ'[i]} ${label(s.key)}: ${fmt117(s.lo)}–${fmt117(s.hi)}`).join('   |   ')+(layout.rows.length!==(rows||[]).length?`   |   ${layout.rows.length.toLocaleString()} / ${(rows||[]).length.toLocaleString()} complete`:'');
  else range.textContent=layout.error||'Choose three numeric axes.';
  return layout.valid?layout:layout;
 };
 const setMode=safeMode=>{ctrl.s.galleryLayout117=safeMode;ctrl.s.drawingHidden=false;ctrl.refreshGalleryAxisUI117();ctrl.rebuild(false).catch(e=>toast(e.message));ctrl.changed();};
 $('galleryNative117').addEventListener('click',()=>setMode('native'),{signal:ctrl.signal});
 $('galleryXYZ117').addEventListener('click',()=>{const keys=availableKeys117(ctrl);if(keys.length<3){toast('XYZ layout needs at least three numeric variables. Run PCA/RMSD or load score data first.');return;}setMode('axes');},{signal:ctrl.signal});
 selects.forEach((sel,i)=>sel.addEventListener('change',()=>{ctrl.s.galleryAxes117[i]=sel.value;ctrl.s.galleryLayout117='axes';ctrl.s.drawingHidden=false;ctrl.refreshGalleryAxisUI117();ctrl.rebuild(false).catch(e=>toast(e.message));ctrl.changed();},{signal:ctrl.signal}));

 // Select sensible axes before the regular applyResult() rebuild. PCA defaults to PC1/PC2/PC3;
 // RMSD/custom analyses use their new values plus the best available catalog score.
 const oldApply=ctrl.applyResult.bind(ctrl);ctrl.applyResult=async(r,kind)=>{
  const candidate=resultKeys117(ctrl,r,kind);if(candidate.length>=3){ctrl.s.galleryAxes117=candidate;ctrl.s.galleryLayout117='axes';}
  const result=await oldApply(r,kind);ctrl.refreshGalleryAxisUI117();return result;
 };
 const oldClear=ctrl.clear.bind(ctrl);ctrl.clear=async()=>{const choice=$('clearChoice')?.value;const out=await oldClear();if(out!==false&&(choice==='analyses'||choice==='all')){ctrl.s.galleryLayout117='native';ctrl.s.galleryAxes117=['pc1','pc2','pc3'];ctrl.refreshGalleryAxisUI117();}return out;};
 ctrl.refreshGalleryAxisUI117();
}
