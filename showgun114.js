/* 1.0.14: bounded gallery browsing, observable loads and stable interaction.
   This module changes presentation only. Analysis populations and saved data are
   never truncated to the gallery window. */
import {$,api,esc,toast,resizer} from './common.js';
import {decode} from './geometry.js';
import {residueKey} from './sequence110.js';

const node=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e;};
const safe=fn=>(...a)=>Promise.resolve().then(()=>fn(...a)).catch(e=>{if(e.name!=='AbortError')toast(e.message||String(e));});
const clone=(e,fn)=>{if(!e)return null;const n=e.cloneNode(true);e.replaceWith(n);n.onclick=safe(fn);return n;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const opacityStep114=v=>Math.round(clamp(Number.isFinite(+v)?+v:1,0,1)*10)/10;
export function galleryWindow114(rows,start=0,count=6){
 count=clamp(Math.floor(+count||6),1,12);
 start=clamp(Math.floor(+start||0),0,Math.max(0,rows.length-count));
 return {start,count,total:rows.length,end:Math.min(rows.length,start+count),rows:rows.slice(start,start+count)};
}
class GeometryCache114 {
 constructor(limit=32*1048576){this.limit=limit;this.bytes=0;this.map=new Map();}
 get(key){const entry=this.map.get(key);if(!entry)return null;this.map.delete(key);this.map.set(key,entry);return entry.mesh;}
 set(key,mesh){if(this.map.has(key))return;const size=mesh.opaque.byteLength+mesh.transparent.byteLength+(mesh.pick?.length||0)*96;if(size>this.limit)return;this.map.set(key,{mesh,size});this.bytes+=size;while(this.bytes>this.limit){const key=this.map.keys().next().value;this.bytes-=this.map.get(key).size;this.map.delete(key);}}
 clear(){this.map.clear();this.bytes=0;}
}
const meanCA=packet=>{const ca=packet.arrays.ca||[],sum=[0,0,0];let n=0;for(let i=0;i<ca.length;i+=3)if(Number.isFinite(ca[i])&&Number.isFinite(ca[i+1])&&Number.isFinite(ca[i+2])){for(let j=0;j<3;j++)sum[j]+=ca[i+j];n++;}return sum.map(x=>x/(n||1));};

export async function rebuildShowGUN114(ctrl){
 const generation=++ctrl.generation;ctrl.readControls();
 const structural=ctrl.filtered.filter(r=>r.atoms>0),mode=ctrl.s.mode;
 ctrl.root.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',!ctrl.s.sequenceActive&&b.dataset.view===mode));
 $('layerControls').hidden=true;ctrl.viewer.galleryWindow114=true;
 ctrl.viewer.mode=mode;ctrl.viewer.setOverview(null,[]);ctrl.viewer.overviewMVP=null;
 if(ctrl.s.drawingHidden||!structural.length){ctrl.viewer.clearModels();$('emptyView').hidden=false;ctrl.updateGallery114?.(structural);return;}
 $('emptyView').hidden=true;
 let ids;
 if(mode==='gallery'){
  const w=galleryWindow114(structural,ctrl.s.galleryStart114,ctrl.s.gallerySize114);ctrl.s.galleryStart114=w.start;ids=w.rows.map(r=>r.id);ctrl.updateGallery114?.(structural);
 }else{
  ids=[...ctrl.selected].filter(id=>ctrl.byId.get(id)?.atoms>0);
  if(!ids.length&&ctrl.s.focus&&ctrl.byId.get(ctrl.s.focus)?.atoms>0)ids=[ctrl.s.focus];
  if(!ids.length)ids=structural.slice(0,4).map(r=>r.id);
  ids=ctrl.demoVisible?ctrl.demoVisible(ids):ids;ids=ids.slice(0,12);
 }
 ctrl.renderStats114??={meshBuilds:0,meshHits:0,alignRequests:0,viewBuilds:0};
 const stats=ctrl.renderStats114,started=performance.now();stats.viewBuilds++;
 ctrl.setLoadProgress114?.({phase:'view',fraction:0,detail:`Preparing ${ids.length} visible structures`},true);
 let transforms=new Map(),center=null;
 if(ctrl.s.align&&ids.length&&ctrl.s.reference&&ctrl.byId.get(ctrl.s.reference)?.atoms>0){
  const seqSelected=new Set(Array.isArray(ctrl.s.sequenceSelected139)?ctrl.s.sequenceSelected139:ids),alignIds=ctrl.s.alignUnselected136?ids:ids.filter(id=>seqSelected.has(id));
  const body={ids:alignIds,reference:ctrl.s.reference,fit:ctrl.s.fit,feature:ctrl.s.feature,mode:ctrl.s.mapping},key=JSON.stringify(body);
  if(!alignIds.length){transforms=new Map();center=null;}
  let promise=alignIds.length?ctrl.fitCache114.get(key):null;
  if(alignIds.length){
   if(!promise){stats.alignRequests++;promise=api('/api/align',body,{signal:ctrl.signal});ctrl.fitCache114.set(key,promise);promise.catch(()=>ctrl.fitCache114.delete(key));while(ctrl.fitCache114.size>24)ctrl.fitCache114.delete(ctrl.fitCache114.keys().next().value);}
   const res=await promise;if(ctrl.closed||generation!==ctrl.generation)return;
   transforms=new Map(res.results.map(r=>[r.id,r]));
   if(res.excluded.length)toast(`Alignment unavailable for ${res.excluded.length} structure(s): ${res.excluded[0].error}`);
   center=meanCA(decode(await ctrl.packet(ctrl.s.reference)));
  }
 }
 const values=ctrl.values();let low=Infinity,high=-Infinity;
 for(const r of values){const v=r[ctrl.s.color];if(Number.isFinite(v)){low=Math.min(low,v);high=Math.max(high,v);}}
 if(!Number.isFinite(low)){low=0;high=1;}
 const meshes=[];
 for(const id of ids){
  if(ctrl.closed||generation!==ctrl.generation)return;
  const t=transforms.get(id),r={...ctrl.byId.get(id),...ctrl.extra.get(id)};
  const options={traceOnly:ctrl.viewer.backend==='canvas-trace',representation:ctrl.s.representation,sidechains:ctrl.s.sidechains,show:ctrl.s.show,hide:ctrl.s.hide,
   highlight:ctrl.s.focusColumns113?.length?ctrl.highlightForModel113?.(id)||'':(ctrl.s.residueSelections?.[id]||[]).join(';')||ctrl.s.highlight,
   focusIsActive:!!ctrl.s.focusColumns113?.length,fade:ctrl.s.fade,fadeOthers:!!ctrl.s.fadeOthers,fadeOpacity:.15,preserveHighlightColor:true,
   color:ctrl.s.color,index:(ctrl.rowIndex114?.get(id)??ctrl.rows.findIndex(x=>x.id===id)),value:r[ctrl.s.color],low,high,...(t?{rotation:t.rotation,translation:t.translation,center}:{})};
  const custom=ctrl.s.demoModelColors?.[id];if(custom&&['split','overlay'].includes(mode)){options.color='solid';options.solidColor=custom;}
  const key=id+'|'+JSON.stringify(options);let mesh=ctrl.meshCache114.get(key);
  if(mesh)stats.meshHits++;
  else{mesh=await ctrl.worker.build(await ctrl.packet(id),options);if(ctrl.closed)return;stats.meshBuilds++;ctrl.meshCache114.set(key,mesh);}
  meshes.push({...mesh,cell:mode==='overlay'?0:meshes.length,displayOpacity114:mode==='overlay'?opacityStep114(ctrl.s.modelOpacity114[id]??1):1});
  ctrl.setLoadProgress114?.({phase:'view',fraction:meshes.length/ids.length,detail:`Cartoon ${meshes.length} / ${ids.length}`},true);
 }
 if(ctrl.closed||generation!==ctrl.generation)return;
 ctrl.viewer.setModels(meshes,mode);ctrl.viewer.focus=ctrl.s.focus;ctrl.viewer.setSelection(ctrl.selected);
 const w=galleryWindow114(structural,ctrl.s.galleryStart114,ctrl.s.gallerySize114);
 $('viewNote').textContent=mode==='gallery'?`Gallery ${w.start+1}-${w.end} / ${w.total.toLocaleString()} structures. Slide to browse; all ${ctrl.rows.length.toLocaleString()} records remain loaded.`:`${meshes.length} visible / ${ctrl.selected.size} picked${ctrl.selected.size>12?' (detail limit: 12; all picks are retained)':''}`;
 $('resourceStatus').textContent=`RENDER ${(ctrl.viewer.bytes()/1048576).toFixed(1)} MiB / MESH CACHE ${(ctrl.meshCache114.bytes/1048576).toFixed(1)} MiB / BINARY ${(ctrl.cache.size/1048576).toFixed(1)} MiB`;
 ctrl.updateOverlay114?.();ctrl.updateComparePicked114?.();
 stats.lastMs=performance.now()-started;stats.visibleIds=[...ids];
}

export function enhanceShowGUN114(ctrl){
 const work=ctrl.root.querySelector('.workbench'),side=ctrl.root.querySelector('.compute-sidebar'),center=ctrl.root.querySelector('.center'),viewport=ctrl.root.querySelector('.viewport');
 work.classList.add('showgun114');
 ctrl.s.galleryStart114??=0;ctrl.s.gallerySize114??=6;ctrl.s.analysisCollapsed114??=false;ctrl.s.modelOpacity114??={};
 ctrl.meshCache114=new GeometryCache114();ctrl.fitCache114=new Map();ctrl.rowIndex114=new Map();
 ctrl.loadEvents114=[];ctrl.loading114=false;

 // Load status lives at the bottom of the LEFT sidebar, independent of Compute.
 const progress=node('section','load-progress114',`<div class="row spread"><strong id="loadPhase114">Ready to load</strong><output id="loadPercent114"></output></div><progress id="loadBar114" max="1" value="0" aria-label="Current load stage"></progress><div id="loadDetail114">Choose files or a folder.</div><small id="loadCount114"></small>`);
 progress.id='loadProgress114';progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');
 const leftSide=ctrl.root.querySelector('.sidebar'),tools=node('div','sidebar-tools114');
 const toolSections=[...leftSide.children].filter(e=>e.classList.contains('section')&&!e.contains($('clearChoice')));
 leftSide.insertBefore(tools,leftSide.firstChild);for(const e of toolSections)tools.append(e);
 leftSide.append(progress);
 ctrl.setLoadProgress114=(d,onlyLoading=false)=>{
  if(ctrl.closed)return;
  ctrl.loadStatus114={...ctrl.loadStatus114,...d};const s=ctrl.loadStatus114;
  const names={prepare:'Preparing',upload:'Uploading',import:'Importing',view:'Building view',done:'Ready',error:'Load failed',warning:'Loaded with warnings'};
  $('loadPhase114').textContent=names[s.phase]||s.phase;progress.dataset.phase=s.phase;
  let fraction=s.fraction;
  if(s.phase==='upload')fraction=s.totalBytes?clamp(s.loadedBytes/s.totalBytes,0,1):(s.completedFiles||0)/Math.max(1,s.totalFiles||1);
  const indeterminate=fraction==null||!Number.isFinite(fraction);
  if(indeterminate){$('loadBar114').removeAttribute('value');$('loadPercent114').textContent='';}else{$('loadBar114').value=clamp(fraction,0,1);$('loadPercent114').textContent=Math.round(clamp(fraction,0,1)*100)+'%';}
  $('loadDetail114').textContent=s.detail||(s.phase==='upload'?s.currentFile||'Sending files':'');
  const mb=x=>(Math.max(0,x||0)/1048576).toFixed(1);
  $('loadCount114').textContent=s.phase==='upload'?`${s.completedFiles||0} / ${s.totalFiles||0} files | ${mb(s.loadedBytes)} / ${mb(s.totalBytes)} MiB`:(s.summary||'');
  const entry={phase:s.phase,fraction:indeterminate?null:fraction,completedFiles:s.completedFiles||0,totalFiles:s.totalFiles||0,detail:$('loadDetail114').textContent};
  ctrl.loadEvents114.push(entry);if(ctrl.loadEvents114.length>100)ctrl.loadEvents114.shift();
 };
 document.addEventListener('ikki-load-progress114',e=>{if(ctrl.loading114)ctrl.setLoadProgress114({...e.detail,detail:e.detail.currentFile});},{signal:ctrl.signal});
 ctrl.onJobProgress114=s=>{if(ctrl.loading114)ctrl.setLoadProgress114({phase:'import',fraction:s.status==='done'?1:s.progress,detail:s.message||s.status});};
 for(const method of ['loadFiles','loadPath']){
  const old=ctrl[method].bind(ctrl);
  ctrl[method]=async(...args)=>{
   if(ctrl.loading114)throw Error('A load is already in progress. Wait for it to finish.');
   ctrl.loading114=true;ctrl.running=true;ctrl.loadStatus114={};ctrl.loadEvents114=[];ctrl.loadResult114=null;
   ctrl.setLoadProgress114({phase:'prepare',fraction:null,detail:'Checking input...'});
   const buttons=['loadDirectory','loadStructure','loadZip','loadServerPath'].map($).filter(Boolean);buttons.forEach(b=>b.disabled=true);
   try{await old(...args);const r=ctrl.loadResult114||{},errors=r.errors?.length||0,structures=ctrl.rows.filter(x=>x.atoms>0).length;ctrl.setLoadProgress114({phase:errors&&!(r.imported>0)?'error':errors?'warning':'done',fraction:errors&&!(r.imported>0)?0:1,detail:errors&&!(r.imported>0)?r.errors[0].error:`${ctrl.rows.length.toLocaleString()} records ready | ${structures.toLocaleString()} with structures`,summary:`${r.imported??0} added${errors?`; ${errors} rejected (see message)`:''}`});}
   catch(e){ctrl.setLoadProgress114({phase:'error',fraction:0,detail:e.message||String(e),summary:'Existing successfully loaded records are retained.'});throw e;}
   finally{ctrl.loading114=false;ctrl.running=false;buttons.forEach(b=>b.disabled=false);ctrl.changed();}
  };
 }
 const oldCatalog=ctrl.catalog.bind(ctrl);ctrl.catalog=async()=>{await oldCatalog();ctrl.rowIndex114=new Map(ctrl.rows.map((r,i)=>[r.id,i]));ctrl.meshCache114.clear();ctrl.fitCache114.clear();};
 const oldAfterLoad=ctrl.afterLoad.bind(ctrl);ctrl.afterLoad=async(result,ref=false)=>{ctrl.loadResult114=result;ctrl.setLoadProgress114({phase:'view',fraction:null,detail:'Updating catalog and visible structures...'},true);await oldAfterLoad(result,ref);};

 // All right-hand tools can be hidden; the show button stays in the main toolbar.
 const toggle=node('button','analysis-toggle114');toggle.id='toggleAnalysis114';toggle.setAttribute('aria-controls','analysisSidebar114');side.id='analysisSidebar114';
 ctrl.root.querySelector('.toolbar').append(toggle);
 const setCollapsed=()=>{work.classList.toggle('analysis-collapsed114',!!ctrl.s.analysisCollapsed114);toggle.textContent=ctrl.s.analysisCollapsed114?'Show analysis':'Hide analysis';toggle.setAttribute('aria-expanded',String(!ctrl.s.analysisCollapsed114));side.hidden=!!ctrl.s.analysisCollapsed114;requestAnimationFrame(()=>{ctrl.viewer.request();ctrl.sequenceGrid113?.draw();ctrl.plot.draw();});};
 toggle.onclick=()=>{ctrl.s.analysisCollapsed114=!ctrl.s.analysisCollapsed114;setCollapsed();ctrl.changed();};setCollapsed();
 const oldUI=ctrl.sequenceUI.bind(ctrl);ctrl.sequenceUI=()=>{oldUI();setCollapsed();ctrl.updateGallery114?.();ctrl.updateOverlay114?.();ctrl.updateComparePicked114?.();};

 // The divider is ABOVE the lower graph, so moving UP increases graph height.
 const oldResize=$('plotResize'),resize=oldResize.cloneNode(false);oldResize.replaceWith(resize);resize.title='Drag up to enlarge the graph; down to shrink';resize.setAttribute('role','separator');resize.setAttribute('aria-orientation','horizontal');resize.tabIndex=0;
 resizer(resize,$('plotPanel'),()=>{ctrl.s.plotHeight=parseFloat($('plotPanel').style.height);ctrl.changed();},-1);
 resize.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const panel=$('plotPanel');panel.style.height=clamp(panel.getBoundingClientRect().height+(e.key==='ArrowUp'?20:-20),80,innerHeight*.65)+'px';ctrl.changed();},{signal:ctrl.signal});

 // One compact result-tab row: exports at the right, not in a separate panel.
 const resultBar=node('div','result-bar114'),tabs=$('variableTabs'),actions=$('plotPanel').querySelector('.graph-actions');
 resultBar.id='resultBar114';tabs.before(resultBar);resultBar.append(tabs);
 if(actions){actions.querySelectorAll('span').forEach(e=>e.remove());actions.setAttribute('aria-label','Graph export');resultBar.append(actions);}
 const oldTabs=ctrl.tabs.bind(ctrl);ctrl.tabs=()=>{oldTabs();actions?.querySelectorAll('button').forEach(b=>{b.disabled=ctrl.s.axes.length===0;});};

 // Bottom Consensus selector uses the SAME strip layout as Align residue.
 $('sequence').classList.remove('single-line');$('sequencePanel').classList.add('consensus-strip-panel114');
 $('sequenceResize').hidden=true;$('sequencePanel').style.height='';
 const tip=node('small','strip-hint114','Click, Shift-click or drag to focus aligned positions; clear restores every residue.');$('sequencePanel').append(tip);

 const nav=node('div','gallery-nav114',`<button id="galleryPrev114" title="Previous gallery window">&#8249;</button><input id="gallerySlider114" type="range" min="0" max="0" value="0" step="1" aria-label="First visible structure"><button id="galleryNext114" title="Next gallery window">&#8250;</button><label>Visible<select id="gallerySize114"><option>1</option><option>4</option><option>6</option><option>9</option><option>12</option></select></label><output id="galleryRange114">0 structures</output>`);
 nav.id='galleryNav114';viewport.before(nav);$('gallerySize114').value=String(ctrl.s.gallerySize114);
 ctrl.updateGallery114=(given)=>{const rows=given||ctrl.filtered.filter(r=>r.atoms>0),w=galleryWindow114(rows,ctrl.s.galleryStart114,ctrl.s.gallerySize114);nav.hidden=ctrl.s.sequenceActive||ctrl.s.mode!=='gallery';ctrl.s.galleryStart114=w.start;$('gallerySlider114').max=String(Math.max(0,rows.length-w.count));$('gallerySlider114').value=String(w.start);$('galleryRange114').textContent=w.total?`${w.start+1}-${w.end} / ${w.total.toLocaleString()}`:'0 structures';$('galleryPrev114').disabled=w.start===0;$('galleryNext114').disabled=w.end>=w.total;};
 const browse=async(start)=>{ctrl.s.galleryStart114=start;ctrl.s.focus=null;ctrl.viewer.focus=null;ctrl.updateGallery114();await ctrl.rebuild(false);ctrl.changed();};
 $('gallerySlider114').oninput=()=>{ctrl.s.galleryStart114=+$('gallerySlider114').value;ctrl.updateGallery114();clearTimeout(ctrl.galleryTimer114);ctrl.galleryTimer114=setTimeout(safe(()=>browse(ctrl.s.galleryStart114)),100);};
 $('gallerySlider114').onchange=safe(async()=>{clearTimeout(ctrl.galleryTimer114);await browse(+$('gallerySlider114').value);});
 $('galleryPrev114').onclick=safe(()=>browse(ctrl.s.galleryStart114-ctrl.s.gallerySize114));$('galleryNext114').onclick=safe(()=>browse(ctrl.s.galleryStart114+ctrl.s.gallerySize114));$('gallerySize114').onchange=safe(async()=>{ctrl.s.gallerySize114=+$('gallerySize114').value;await browse(ctrl.s.galleryStart114);});
 const oldPick=ctrl.pick.bind(ctrl);ctrl.pick=async(id,...rest)=>{if(ctrl.s.mode==='gallery'){const rows=ctrl.filtered.filter(r=>r.atoms>0),i=rows.findIndex(r=>r.id===id);if(i>=0&&(i<ctrl.s.galleryStart114||i>=ctrl.s.galleryStart114+ctrl.s.gallerySize114))ctrl.s.galleryStart114=i;}return oldPick(id,...rest);};

 // Stable overlay controls are siblings of the canvas. Viewer redraw must not
 // replace the range input under the pointer while dragging.
 const overlay=node('div','overlay-controls114');overlay.id='overlayControls114';overlay.hidden=true;viewport.append(overlay);ctrl.viewer.overlayControls114=true;
 ctrl.updateOverlay114=()=>{const active=!ctrl.s.sequenceActive&&ctrl.s.mode==='overlay';overlay.hidden=!active;if(!active)return;
  const meshes=ctrl.viewer.models,key=meshes.map(m=>m.meta.id+':'+m.meta.name).join('|');
  if(overlay.dataset.key!==key){overlay.dataset.key=key;overlay.replaceChildren();for(const m of meshes){const id=m.meta.id,row=node('div','overlay-row114');row.dataset.modelId=id;const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='1';slider.step='.1';slider.value=String(ctrl.s.modelOpacity114[id]??1);slider.setAttribute('aria-label','Opacity '+m.meta.name);const score=node('output','');score.textContent=(+slider.value).toFixed(1);const name=node('button','overlay-name114',esc(m.meta.name));name.title=m.meta.name;name.onclick=safe(()=>ctrl.pick(id,false));slider.oninput=()=>{const value=opacityStep114(slider.value);ctrl.s.modelOpacity114[id]=value;score.textContent=value.toFixed(1);for(const mesh of ctrl.viewer.models)if(mesh.meta.id===id)mesh.displayOpacity114=value;ctrl.viewer.request();ctrl.changed();};row.append(slider,score,name);if(window.DEMO_R5)row.append(window.DEMO_R5.colorButton(ctrl,id,m.meta.name));overlay.append(row);}}
  for(const m of meshes)m.displayOpacity114=opacityStep114(ctrl.s.modelOpacity114[m.meta.id]??1);
 };
 const compare=node('div','compare-picked114');compare.id='comparePicked114';compare.hidden=true;$('sequencePanel').after(compare);
 ctrl.updateComparePicked114=()=>{const columns=ctrl.s.focusColumns113||[],active=!ctrl.s.sequenceActive&&ctrl.s.mode==='split'&&columns.length>0;compare.hidden=!active;if(!active)return;
  const entries=ctrl.viewer.models.map(m=>({m,row:ctrl.sequenceRowMap113?.get(m.meta.id)}));const key=entries.map(e=>e.m.meta.id).join('|')+'|'+columns.join(',');if(compare.dataset.key===key)return;compare.dataset.key=key;compare.replaceChildren();
  const title=node('div','compare-pick-title114',`Picked positions in the ${entries.length} displayed structures`);compare.append(title);
  for(const {m,row} of entries){const line=node('div','compare-pick-line114');line.dataset.modelId=m.meta.id;const name=node('span','compare-pick-name114',esc(m.meta.name));name.title=m.meta.name;const letters=node('div','compare-pick-cells114');for(const j of columns){const aa=String(row?.sequence?.[j]||'-').slice(0,1)||'-';const b=node('span','compare-picked-cell114',`<b>${esc(aa)}</b>`);b.dataset.column=String(j);b.title=`Consensus column ${j+1}; ${m.meta.name}`;letters.append(b);}line.append(name,letters);compare.append(line);}
 };

 // Remove three generations of click listeners. A view change issues exactly
 // one build, and cached geometry is independent of Gallery/Overlay/Compare.
 ctrl.switchView114=async(mode)=>{const start=performance.now();ctrl.s.sequenceActive=mode==='sequence';if(mode!=='sequence'){ctrl.s.mode=mode;ctrl.s.drawingHidden=false;}ctrl.sequenceUI();await new Promise(requestAnimationFrame);if(ctrl.closed)return;await ctrl.rebuild(false);ctrl.updateOverlay114();ctrl.updateComparePicked114();ctrl.viewer.request();ctrl.lastSwitch114={mode,ms:performance.now()-start};ctrl.changed();};
 for(const b of [...ctrl.root.querySelectorAll('[data-view]')]){const mode=b.dataset.view;clone(b,()=>ctrl.switchView114(mode));}
 clone($('sequenceMode'),()=>ctrl.switchView114('sequence'));
 const oldRebuild=ctrl.rebuild.bind(ctrl);ctrl.rebuild=async(...a)=>{await oldRebuild(...a);if(ctrl.closed)return;ctrl.updateGallery114();ctrl.updateOverlay114();ctrl.updateComparePicked114();};
 const oldFocus=ctrl.focusColumns113;ctrl.focusColumns113=(cols,final)=>{oldFocus(cols,final);ctrl.updateComparePicked114();};
 ctrl.onDispose(()=>{clearTimeout(ctrl.galleryTimer114);ctrl.meshCache114.clear();ctrl.fitCache114.clear()});
 ctrl.updateGallery114();
}
