/* IkkiTosen 1.0.39-r1: targeted 2026-10 UI repairs.
 * Small, reversible layer after 1.0.39 hotfixes; keeps existing API semantics.
 */
import {api, esc, toast} from './common.js';
import {Distribution, label} from './plot.js';

const el=(tag,cls='',text='')=>{const node=document.createElement(tag);node.className=cls;node.textContent=text;return node};
const safe=(fn)=>(...args)=>Promise.resolve().then(()=>fn(...args)).catch(e=>{if(e?.name!=='AbortError')toast(e?.message||String(e))});
const find=(root,selector)=>root.querySelector(selector);

// Common launcher: existing trusted-Python workflows are reused, never copied.
function installAddAnalysis141(ctrl){
 const root=ctrl.root;
 const panes=[...root.querySelectorAll('.sequence-tools121,.structure-tools121')];
 if(!panes.length)return;
 for(const pane of panes){
  const flow=pane.querySelector('.flow-block132[data-flow132="add"]')||pane;
  if(flow.querySelector('.add-analysis141'))continue;
  const btn=el('button','full add-analysis141 analysis-add143','Add analysis...');
  btn.type='button';flow.append(btn);
  const context=pane.classList.contains('sequence-tools121')?'sequence':'structure';
  btn.onclick=()=>{
   // Existing plugin handlers resolve their context from the active inspector.
   ctrl.s.analysisInspector121=context;
   const dialog=document.getElementById('dialog'),body=document.getElementById('dialogBody');
   body.replaceChildren();body.append(el('h2','',`Add ${context} analysis`));
   const choices=[
    ['New analysis','Open a trusted Python editor and register an analysis.', 'addAnalysis'],
    ['Templates','Explore template descriptions, open code or download .py.', 'getTemplate'],
    ['Import analysis code','Import an existing .py file to review and register.', 'importAnalysis'],
   ];
   for(const [name,description,id] of choices){
    const row=el('div','analysis-choice141'),b=el('button','full',name),hint=el('small','',description);
    b.onclick=()=>{dialog.close();const control=find(root,'#'+id);if(!control){toast('This analysis option is unavailable.');return;}control.click();};
    row.append(b,hint);body.append(row);
   }
   body.append(el('small','','Local Python is not sandboxed. Review the code and explicitly approve execution.'));
   dialog.showModal();
  };
 }
 // The old actions must remain in the DOM for the official handlers to work;
 // visual duplication is avoided by styling just the old button rows.
 root.classList.add('unified-analysis141');
}

function normalizeShowAnalysis141(ctrl){
 const root=ctrl.root;
 for(const pane of root.querySelectorAll('.sequence-tools121,.structure-tools121')){
  const blocks=[...pane.querySelectorAll(':scope > .flow-block132')];
  const found=new Set();
  for(const k of ['add','selection','compute','export']){
   const b=blocks.find(x=>x.dataset.flow132===k);
   if(b&&!found.has(b)){pane.append(b);found.add(b);}
  }
  // The shared selection-group slot is intentionally managed by ShowGN132.
  pane.classList.add('analysis-workflow141');
 }
}

export function enhanceShowGN141(ctrl){
 const root=ctrl.root,s=ctrl.s;
 root.classList.add('showgn141');
 installAddAnalysis141(ctrl);
 normalizeShowAnalysis141(ctrl);
 root.querySelectorAll('[data-analysis-inspector]').forEach(b=>b.addEventListener('click',()=>queueMicrotask(()=>{normalizeShowAnalysis141(ctrl);ctrl.refreshPlugins?.().catch(()=>{});}),{signal:ctrl.signal}));
 // Explain the currently selected built-in analysis and only its relevant controls.
 const kind=find(root,'#computeKind'),str=find(root,'.structure-tools121 .flow-block132[data-flow132="compute"]');
 if(kind&&str){
  const help=el('small','analysis-condition-help141');str.prepend(help);
  const notes={rmsd:'RMSD: reference, fit region, atom selection and evaluation region.',pca:'PCA: reference, matching residues, components and cluster count.',pore:'Fast Pore: pore axis, step and initial point (optional).',distance:'Distance: groups A and B, axis and centre method.',com:'Centre of mass: atom selection and analysis scope.'};
  const refresh=()=>{help.textContent=notes[kind.value]||'Set the parameters required by this analysis method.';};
  kind.addEventListener('change',refresh,{signal:ctrl.signal});refresh();
 }

 // Replace the *gallery entry* with a real metrics/analysis explorer; Overlay
 // and Compare remain available for three-dimensional structure inspection.
 const button=find(root,'[data-view="gallery"]'),center=find(root,'.center'),viewPort=find(center,'.viewport');
 if(!button||!center||!viewPort)return;
 button.textContent='Analysis view';button.title='Imported confidence metrics and computed analysis values';
 const view=el('section','analysis-view141');view.id='analysisView141';view.innerHTML=`
  <div class="analysis-view-head141"><div><h2>Analysis view</h2><small>Imported predictions and computed results · linked by structure ID</small></div>
  <label class="inline"><input type="checkbox" id="analysisBottom141"> Expand lower Sequence / Structure panels</label></div>
  <div class="analysis-view-controls141"><label>X metric<select id="analysisX141"></select></label><label>Y metric<select id="analysisY141"><option value="">None (1D)</option></select></label><label>Rows<select id="analysisRows141"><option value="filtered">Filtered</option><option value="picked">Picked only</option><option value="all">All loaded</option></select></label></div>
  <div class="analysis-view-plot141"><canvas id="analysisCanvas141" aria-label="Analysis metric distribution"></canvas></div>
  <div class="analysis-view-count141" id="analysisCount141"></div>
  <div class="analysis-view-table141"><table><thead id="analysisHead141"></thead><tbody id="analysisBody141"></tbody></table></div>`;
 viewPort.before(view);
 const chart=new Distribution(find(view,'#analysisCanvas141'),id=>safe(async()=>{await ctrl.pick(id,false);render();})(),()=>{});
 let lastMetrics='';
 const displayKey=k=>k==='mean_plddt'?'Mean pLDDT':k==='ranking_score'?'Ranking':k==='overall_confidence'?'Overall confidence':label(k);
 const numericMetrics=rows=>{
  const preferred=['mean_plddt','ranking_score','overall_confidence','rmsd','fit_rmsd','pc1','pc2','distance_A','pore_min_A','pore_mean_A'];
  const keys=new Set(preferred.filter(k=>rows.some(r=>Number.isFinite(Number(r[k])))));
  for(const r of rows)for(const [k,v] of Object.entries(r))if(!keys.has(k)&&typeof v==='number'&&Number.isFinite(v)&&!['atoms','residues','protein_residues','frame','resindex'].includes(k)&&!/^system_index/i.test(k))keys.add(k);
  return [...keys];
 };
 function render(){
  if(ctrl.closed||!s.analysisView141)return;
  const all=ctrl.values?.()||[],keys=numericMetrics(all),x=find(view,'#analysisX141'),y=find(view,'#analysisY141'),scope=find(view,'#analysisRows141');
  const sig=keys.join('|');if(sig!==lastMetrics){
   const px=s.analysisX141||x.value,py=s.analysisY141||y.value;
   x.replaceChildren(...keys.map(k=>{const o=el('option','',displayKey(k));o.value=k;return o}));
   y.replaceChildren(Object.assign(el('option','','None (1D)'),{value:''}),...keys.map(k=>{const o=el('option','',displayKey(k));o.value=k;return o}));
   x.value=keys.includes(px)?px:(keys.includes('mean_plddt')?'mean_plddt':keys[0]||'');
   y.value=keys.includes(py)?py:'';lastMetrics=sig;
  }
  scope.value=s.analysisRows141||'filtered';
  let rows=all;if(scope.value==='filtered'){const ids=new Set(ctrl.filtered.map(r=>r.id));rows=all.filter(r=>ids.has(r.id));}if(scope.value==='picked')rows=all.filter(r=>ctrl.selected.has(r.id));
  s.analysisX141=x.value;s.analysisY141=y.value;s.analysisRows141=scope.value;
  const axes=[x.value,y.value].filter(Boolean);
  if(axes.length){const plotted=rows.slice(0,4000);chart.set(plotted,axes,plotted.map(r=>r.id),ctrl.selected,'identity',ctrl.identityColor133||null);}
  else chart.set([],[],[],[], 'identity');
  const columns=[...new Set(['name',...keys.filter(k=>['mean_plddt','ranking_score','overall_confidence'].includes(k)),...axes,...keys.filter(k=>!axes.includes(k))])].slice(0,13);
  const head=find(view,'#analysisHead141'),body=find(view,'#analysisBody141');
  const tr=el('tr');for(const k of columns)tr.append(el('th','',k==='name'?'Design':displayKey(k)));head.replaceChildren(tr);
  const fragment=document.createDocumentFragment();
  for(const r of rows.slice(0,500)){
   const tr=el('tr');tr.classList.toggle('active',ctrl.selected.has(r.id));tr.title=r.id;
   for(const key of columns){const value=r[key],cell=el('td','',key==='name'?String(value??r.id):Number.isFinite(Number(value))&&value!==null&&value!==undefined?Number(value).toFixed(3):'—');tr.append(cell)}
   tr.onclick=safe(async()=>{await ctrl.pick(r.id,false);render();});fragment.append(tr);
  }
  body.replaceChildren(fragment);
  find(view,'#analysisCount141').textContent=`${rows.length.toLocaleString()} records · ${keys.length} numeric variables · plot: first ${Math.min(rows.length,4000)}, table: first ${Math.min(rows.length,500)}`;
 }
 const on=()=>{
  ctrl.suite120?.leave?.();center.classList.remove('suite-active120');
  s.sequenceActive=false;ctrl.sequenceUI?.();
  s.analysisView141=true;root.classList.add('analysis-view141-on');
  root.classList.toggle('analysis-bottom141-open',!!s.analysisBottom141);
  for(const b of root.querySelectorAll('.main-views121 [data-view],#sequenceMode'))b.classList.toggle('active',b===button);
  find(view,'#analysisBottom141').checked=!!s.analysisBottom141;
  view.hidden=false;render();ctrl.changed();
 };
 const off=()=>{if(!s.analysisView141)return;s.analysisView141=false;root.classList.remove('analysis-view141-on','analysis-bottom141-open');view.hidden=true;ctrl.changed();};
 button.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();on();},{capture:true,signal:ctrl.signal});
 for(const other of root.querySelectorAll('.main-views121 [data-view]:not([data-view="gallery"]),#sequenceMode'))other.addEventListener('click',off,{capture:true,signal:ctrl.signal});
 find(view,'#analysisBottom141').onchange=e=>{s.analysisBottom141=e.target.checked;root.classList.toggle('analysis-bottom141-open',s.analysisBottom141);ctrl.changed();};
 for(const id of ['analysisX141','analysisY141','analysisRows141'])find(view,'#'+id).addEventListener('change',()=>{const x=find(view,'#analysisX141'),y=find(view,'#analysisY141');s.analysisX141=x.value;s.analysisY141=y.value;s.analysisRows141=find(view,'#analysisRows141').value;render();ctrl.changed();},{signal:ctrl.signal});
 const oldCatalog=ctrl.catalog?.bind(ctrl);if(oldCatalog)ctrl.catalog=async(...a)=>{const result=await oldCatalog(...a);if(s.analysisView141)render();return result;};
 const oldApply=ctrl.applyResult?.bind(ctrl);if(oldApply)ctrl.applyResult=async(...a)=>{const result=await oldApply(...a);if(s.analysisView141)render();return result;};
 const oldFilter=ctrl.applyFilters?.bind(ctrl);if(oldFilter)ctrl.applyFilters=async(...a)=>{const result=await oldFilter(...a);if(s.analysisView141)render();return result;};
 ctrl.onDispose(()=>{chart.dispose()});
 view.hidden=true;
 if(s.analysisView141)queueMicrotask(on);
}

function addSomaVisibility141(ctrl){
 const root=ctrl.root,s=ctrl.s,display=[...root.querySelectorAll('.sidebar > .soma-tab-pane136')][1];
 if(!display)return;
 s.sequenceVisible141??=true;s.alignResidueVisible141??=true;
 const box=el('section','section soma-visibility141');
 const title=el('h4','','MainWindow panels');box.append(title);
 for(const [key,text] of [['sequenceVisible141','Sequence view'],['alignResidueVisible141','Align residues']]){
  const line=el('label','soma-visible-toggle141'),input=document.createElement('input');input.type='checkbox';input.checked=!!s[key];
  input.onchange=()=>{s[key]=input.checked;apply();ctrl.changed();};line.append(input,document.createTextNode(text+' ON / OFF'));box.append(line);
 }
 display.prepend(box);
 const apply=()=>{
  root.classList.toggle('soma-sequence-hidden141',!s.sequenceVisible141);
  root.classList.toggle('soma-align-hidden141',!s.alignResidueVisible141);
  requestAnimationFrame(()=>{ctrl.viewer?.request();ctrl.analysisPlot?.draw?.();});
 };
 apply();ctrl.applySomaVisibility141=apply;
}

function fastPlaybackSkip141(ctrl){
 // Last-frame shortcut: if all systems resolve to the same stored frames while
 // playing, avoid a second fetch/decode/mesh cycle. The authoritative frame
 // cache and visibility updates are still performed on changed frames.
 const previous=ctrl.updateFrame?.bind(ctrl),root=ctrl.root,s=ctrl.s;
 if(!previous)return;
 let lastSignature=null;
 ctrl.updateFrame=async(time,generation)=>{
  if(!ctrl.playing||!ctrl.systems.length||s.hidden){lastSignature=null;return previous(time,generation)}
  const ids=ctrl.systems.map(sys=>{
   const t0=Number(sys.t0),dt=Number(sys.dt),n=Number(sys.frames);
   if(!(dt>0)||!(n>0))return null;
   const frame=Math.max(0,Math.min(n-1,Math.floor((time-t0)/dt+.5)));
   return `${sys.id}:${frame}`;
  });
  if(ids.some(v=>v===null))return previous(time,generation);
  const layer=JSON.stringify([s.displayLayers127,s.align,s.fit,s.pbcMode,s.centerMode,s.centerSelection,s.mode,s.focus,s.highlights,s.sequenceSelected139,s.hiddenSequenceRows]);
  const sig=ids.join('|')+'|'+layer;
  if(lastSignature===sig&&generation===ctrl.generation){
   const v=find(root,'#timeValue'),range=find(root,'#timeSlider');
   if(v)v.value=time;if(range)range.value=time;
   return;
  }
  lastSignature=sig;return previous(time,generation);
 };
}


function installSomaAnalysisLayout141(ctrl){
 const root=ctrl.root,s=ctrl.s;
 const panes=[...root.querySelectorAll('.sidebar > .soma-tab-pane136')],analysis=panes[2];
 if(!analysis)return;
 const nav=el('nav','soma-analysis-nav141');
 for(const name of ['sequence','structure']){
  const b=el('button','',name==='sequence'?'Sequence':'Structure');
  b.type='button';b.dataset.analysisContext141=name;
  b.onclick=()=>{
   s.analysisContext141=name;
   for(const button of nav.querySelectorAll('button'))button.classList.toggle('active',button.dataset.analysisContext141===name);
   ctrl.refreshPlugins?.().catch(e=>toast(e.message));ctrl.changed();
  };
  nav.append(b);
 }
 analysis.prepend(nav);
 const workflow=el('div','soma-workflow141');analysis.append(workflow);
 const blocks={};
 for(const [kind,heading] of [['add','Add analysis'],['selection','Selection group'],['compute','Compute'],['export','Export']]){
  const block=el('section','flow-block132');block.dataset.flow132=kind;block.append(el('h4','',heading));workflow.append(block);blocks[kind]=block;
 }
 const sections=[...analysis.children].filter(n=>n!==nav&&n!==workflow);
 for(const section of sections){
  if(section.id==='somaExport138'||section.querySelector?.('#somaExport138'))blocks.export.append(section);
  else if(section.querySelector?.('.extension-tools')||section.classList?.contains('extension-tools'))blocks.add.append(section);
  else blocks.compute.append(section);
 }
 // Keep the selection block only if a real control has been placed there.
 if(!blocks.selection.querySelector('input,select,button'))blocks.selection.remove();
 const add=el('button','full analysis-add143','Add analysis...');blocks.add.append(add);
 add.onclick=()=>{
  const dialog=document.getElementById('dialog'),body=document.getElementById('dialogBody');
  body.replaceChildren(el('h2','',`Add ${s.analysisContext141||'structure'} analysis`));
  for(const [text,description,target] of [
   ['New analysis','Review or register trusted Python code.','addAnalysis'],
   ['Templates','Browse and download existing example analysis code.','getTemplate'],
   ['Import analysis code','Open an existing .py file for review.','importAnalysis']]){
   const row=el('div','analysis-choice141'),b=el('button','full',text);
   b.onclick=()=>{dialog.close();const targetButton=root.querySelector('#'+target);if(targetButton)targetButton.click();else toast('Analysis control unavailable.');};
   row.append(b,el('small','',description));body.append(row);
  }
  dialog.showModal();
 };
 const chosen=nav.querySelector(`[data-analysis-context141="${s.analysisContext141||'structure'}"]`)||nav.lastElementChild;
 chosen.click();
}

export function enhanceSomaTO141(ctrl){
 const root=ctrl.root,s=ctrl.s;root.classList.add('somato141');
 // The legacy secondary Sequence tab was already hidden, but the toolbar
 // entry survived; keep the actual per-system sequence view below the canvas.
 find(root,'#somaSequenceMode')?.remove();
 find(root,'#sequencePanel')?.setAttribute('aria-hidden','true');
 addSomaVisibility141(ctrl);
 installSomaAnalysisLayout141(ctrl);
 const center=find(root,'.center'),timeline=find(center,'.timeline');
 if(timeline){center.append(timeline);timeline.classList.add('timeline-fixed141');}
 fastPlaybackSkip141(ctrl);
 const oldReload=ctrl.reload?.bind(ctrl);if(oldReload)ctrl.reload=async(...args)=>{const result=await oldReload(...args);ctrl.applySomaVisibility141?.();return result;};
}
