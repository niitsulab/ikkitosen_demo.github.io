/* IkkiTosen 1.0.39-r5: final UI composition and TimeSeries integration.
 * Install after release141fix. Never clone existing controls with live listeners.
 * Existing scientific kernels and API payloads are deliberately preserved.
 */
import {toast} from './common.js';
const make=(tag,cls='',content='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=content;return e;};
const safe=fn=>(...args)=>Promise.resolve().then(()=>fn(...args)).catch(e=>{if(e?.name!=='AbortError')toast(e?.message||String(e));});
const get=(root,id)=>root.querySelector('#'+id);

// Move controls with their event listeners. Never rebuild the DOM from innerHTML.
function fieldGroup(root,id){
 const input=get(root,id);if(!input)return null;
 if(input.closest('.field-condition142'))return input.closest('.field-condition142');
 let label=input.closest('label');
 if(!label){
  const prev=input.previousElementSibling;
  const holder=make('div','field-condition142');
  input.parentElement.insertBefore(holder,prev?.tagName==='LABEL'?prev:input);
  if(prev?.tagName==='LABEL')holder.append(prev);
  holder.append(input);return holder;
 }
 // A label can wrap several controls; move it as a whole, without cloning.
 const holder=make('div','field-condition142');label.parentElement.insertBefore(holder,label);holder.append(label);
 return holder;
}
function showFields(root, ids, wanted){
 for(const id of ids){const holder=fieldGroup(root,id);if(holder)holder.hidden=!wanted.has(id);}
}
function settleShowGNWorkflow142(ctrl){
 const root=ctrl.root;
 for(const pane of root.querySelectorAll('.sequence-tools121,.structure-tools121')){
  const seq=pane.classList.contains('sequence-tools121');
  const direct=[...pane.children];
  const blocks=direct.filter(n=>n.dataset?.flow132||n.dataset?.flowSlot132);
  const slots={};for(const block of blocks){const key=block.dataset.flow132||block.dataset.flowSlot132;if(key)slots[key]??=block;}
  for(const key of ['add','selection','compute','export'])if(slots[key])pane.append(slots[key]);
  // 132 owns the shared selection group: do not duplicate it when changing tabs.
  pane.classList.add('analysis-workflow142');
  for(const block of [...pane.children].filter(n=>n.dataset?.flow132)){
   block.classList.add('flow-section142');
   if(!block.querySelector(':scope > h3,:scope > h4'))block.prepend(make('h3','',({add:'Add analysis',selection:'Selection group',compute:'Compute',export:'Export'})[block.dataset.flow132]||''));
  }
  pane.dataset.domain142=seq?'sequence':'structure';
 }
}
function installShowGNParameters142(ctrl){
 const root=ctrl.root,kind=get(root,'computeKind'),scope=root.querySelector('.structure-tools121');if(!kind||!scope)return;
 const ids=['referenceName','fitResidues','featureResidues','mapping','analysisSelection110','fitAtomSelection110','components','clusters','distanceA110','distanceB110','distanceAxis110','distanceCenter110','rangeTarget','rangeChain','rangeStart','rangeEnd','setRange'];
 const form=scope.querySelector('.flow-block132[data-flow132="compute"]');
 if(!form)return;
 scope.querySelector('.analysis-condition-help141')?.remove();
 const note=make('small','analysis-parameter-note142');form.prepend(note);
 const pore=root.querySelector('.structure-tools121 .pore-options110');
 const residue=scope.querySelector('.section:has(#fitResidues,#featureResidues)');
 const required={
  rmsd:['referenceName','fitResidues','featureResidues','mapping','analysisSelection110','fitAtomSelection110','rangeTarget','rangeChain','rangeStart','rangeEnd','setRange'],
  pca:['referenceName','fitResidues','featureResidues','mapping','analysisSelection110','fitAtomSelection110','components','clusters','rangeTarget','rangeChain','rangeStart','rangeEnd','setRange'],
  distance:['analysisSelection110','distanceA110','distanceB110','distanceAxis110','distanceCenter110'],
  pore:['analysisSelection110'],com:['analysisSelection110']
 };
 const descriptions={
  rmsd:'Reference, matching residues, fitted atoms and evaluation residues.',
  pca:'Reference, fitting range, components and cluster count.',
  distance:'Atom groups A/B, component and centre method.',
  pore:'Protein selection, pore axis, step and optional starting point.',
  com:'Atom selection and population for centre of mass.'
 };
 const refresh=()=>{
  const key=kind.value,wanted=new Set(required[key]||['analysisSelection110']);
  showFields(scope,ids,wanted);
  if(pore)pore.hidden=!['pore','hole','chap'].includes(key);
  if(residue)residue.classList.toggle('condition-hidden142',!['rmsd','pca'].includes(key));
  note.textContent=descriptions[key]||'Only controls relevant to the chosen analysis are displayed.';
 };
 kind.addEventListener('change',()=>requestAnimationFrame(refresh),{signal:ctrl.signal});refresh();
}
function installShowGNStatus142(ctrl){
 const root=ctrl.root,s=ctrl.s;
 const apply=()=>{
  const on=!!s.analysisView141;
  root.classList.toggle('analysis-view141-on',on);
  root.classList.toggle('analysis-bottom141-open',on&&!!s.analysisBottom141);
  const btn=root.querySelector('.main-views121 [data-view="gallery"]');if(btn)btn.textContent='Analysis view';
  const v=get(root,'analysisView141');if(v)v.hidden=!on;
 };
 const gallery=root.querySelector('.main-views121 [data-view="gallery"]');
 gallery?.addEventListener('click',()=>requestAnimationFrame(apply),{signal:ctrl.signal});
 root.querySelectorAll('.main-views121 [data-view]:not([data-view="gallery"]),#sequenceMode').forEach(b=>b.addEventListener('click',()=>requestAnimationFrame(apply),{signal:ctrl.signal}));
 const old=ctrl.applyResult?.bind(ctrl);if(old)ctrl.applyResult=async(...args)=>{const r=await old(...args);if(s.analysisView141)requestAnimationFrame(()=>ctrl.analysisPlot141?.draw?.());return r;};
 requestAnimationFrame(apply);
}
export function enhanceShowGN142(ctrl){
 const root=ctrl.root;root.classList.add('showgn142');
 settleShowGNWorkflow142(ctrl);installShowGNParameters142(ctrl);installShowGNStatus142(ctrl);
 root.querySelectorAll('[data-analysis-inspector]').forEach(button=>button.addEventListener('click',()=>{
  requestAnimationFrame(()=>{settleShowGNWorkflow142(ctrl);installShowGNParameters142RefreshOnly(ctrl);});
 },{signal:ctrl.signal}));
 // Earlier releases reparent once via queueMicrotask and once via animation frame.
 requestAnimationFrame(()=>requestAnimationFrame(()=>settleShowGNWorkflow142(ctrl)));
}
function installShowGNParameters142RefreshOnly(ctrl){get(ctrl.root,'computeKind')?.dispatchEvent(new Event('change'));}

function installSomaVisibility142(ctrl){
 const root=ctrl.root,s=ctrl.s;
 get(root,'sequencePanel')?.setAttribute('hidden','');
 get(root,'somaSequenceResize')?.setAttribute('hidden','');
 const set=()=>{
  root.classList.toggle('soma-sequence-hidden141',s.sequenceVisible141===false);
  root.classList.toggle('soma-align-hidden141',s.alignResidueVisible141===false);
 };
 set();ctrl.applySomaVisibility142=set;
}
function fixSomaProgress142(ctrl){
 const root=ctrl.root,panel=get(root,'loadProgress114');if(!panel)return;
 // Keep the event-connected panel in the sidebar. Moving it preserves all
 // upload/job listeners while removing the former floating window overlay.
 const sidebar=root.querySelector('.sidebar');if(!sidebar)return;
 let dock=sidebar.querySelector('#somaProgressDock143');
 if(!dock){dock=make('div','soma-progress-dock143');dock.id='somaProgressDock143';sidebar.append(dock);}
 dock.append(panel);
 panel.classList.remove('soma-progress-fixed142');
 panel.classList.add('soma-progress-embedded143');
}
function installSomaParameters142(ctrl){
 const root=ctrl.root,kind=get(root,'somaAnalysisKind');if(!kind)return;
 const ids=['analysisSelection','analysisFit','analysisFeature','somaFitAtoms110'];
 const pore=root.querySelector('.pore-options110');
 const distance=get(root,'somaDistance110');
 const note=make('small','analysis-parameter-note142');kind.closest('.section')?.prepend(note);
 const rules={rmsd:['analysisSelection','analysisFit','analysisFeature','somaFitAtoms110'],rmsf:['analysisSelection','somaFitAtoms110'],hbond:['analysisSelection'],pore:['analysisSelection'],hole:['analysisSelection'],chap:['analysisSelection'],distance:['analysisSelection']};
 const descriptions={rmsd:'Reference frame, fit region, evaluation residues and atom selection.',rmsf:'Atom selection and fitting atoms; trajectory time range/stride below.',hbond:'Geometric H-bond contacts; choose atom selection.',pore:'Pore axis, step and optional initial point.',distance:'Specify group A/B and component. The selected analysis applies to the current Systems.'};
 const refresh=()=>{
  const key=kind.value,wanted=new Set(rules[key]||['analysisSelection']);
  showFields(root,ids,wanted);
  if(pore)pore.hidden=!['pore','hole','chap'].includes(key);
  if(distance)distance.hidden=key!=='distance';
  note.textContent=descriptions[key]||'Configure the selected trajectory analysis.';
 };
 kind.addEventListener('change',()=>requestAnimationFrame(refresh),{signal:ctrl.signal});refresh();
}
function hideSomaInternalMetrics142(ctrl){
 const root=ctrl.root;
 const regex=/^system_index(?:_?\d+)?$/i;
 const hide=()=>{
  // Keep system_index136 in the data: plot.js uses it to assign stable colours.
  for(const b of root.querySelectorAll('#somaVariables button'))if(regex.test((b.textContent||'').trim()))b.remove();
  for(const opt of root.querySelectorAll('#somaAnalysisColor option')){
   const key=(opt.value||'').split('|').at(-1);if(regex.test(key))opt.remove();
  }
 };
 const observer=new MutationObserver(hide);
 for(const node of [get(root,'somaVariables'),get(root,'somaAnalysisColor')])if(node)observer.observe(node,{childList:true});
 ctrl.onDispose(()=>{observer.disconnect()});hide();
}
function installSomaFrames142(ctrl){
 const root=ctrl.root,s=ctrl.s,plot=root.querySelector('.soma-analysis');if(!plot)return;
 const pane=make('div','soma-frame-picker142');pane.innerHTML=`<label>TimeSeries frame<select id="somaFrameSelect142" aria-label="Choose analysed frame"></select></label><small id="somaFrameInfo142">Select a TimeSeries analysis result or a point in its graph.</small>`;
 plot.prepend(pane);
 const select=get(root,'somaFrameSelect142'),note=get(root,'somaFrameInfo142');
 let frameRows=[],chosen=null;
 const frameMeta=row=>{
  const sid=row?.system||row?.sid||ctrl.currentAnalysis?.system||s.focus||ctrl.systems[0]?.id;
  const raw=row?.time??row?.time_ps;
  const time=raw==null?NaN:Number(raw);
  if(!sid||!Number.isFinite(time)||!ctrl.systems.some(sys=>sys.id===sid))return null;
  return {sid,time,frame:row?.frame??null,id:row?.id};
 };
 const describe=m=>`${ctrl.systems.find(sys=>sys.id===m.sid)?.name||m.sid} · ${m.frame==null?'frame at ':`frame ${m.frame} / `}${m.time.toFixed(3)} ps`;
 const choose=(m,seek)=>{
  chosen=m;note.textContent='Selected: '+describe(m);
  select.querySelector('option[value="graph-selected"]')?.remove();
  const ix=frameRows.findIndex(x=>x.id===m.id);
  if(ix>=0)select.value=String(ix);
  else{const option=make('option','',describe(m)+' (selected from graph)');option.value='graph-selected';select.append(option);select.value='graph-selected';}
  if(seek){s.focus=m.sid;ctrl.seek(m.time).catch(e=>toast(e.message));}
 };
 const refill=()=>{
  const rows=(ctrl.analysisRows||[]).map(frameMeta).filter(Boolean);
  frameRows=rows.length<=2500?rows:rows.filter((_,i)=>i===0||i===rows.length-1||i%Math.ceil(rows.length/2500)===0);
  select.replaceChildren();
  for(const [i,m] of frameRows.entries()){
   const op=make('option','',describe(m));op.value=String(i);select.append(op);
  }
  pane.hidden=frameRows.length===0;
  if(frameRows.length){const candidate=chosen&&frameRows.find(m=>m.id===chosen.id)||frameRows[0];choose(candidate,false);}
  else chosen=null;
 };
 select.onchange=()=>{const x=frameRows[Number(select.value)];if(x)choose(x,true);};
 const originalShow=ctrl.showAnalysis?.bind(ctrl);
 if(originalShow)ctrl.showAnalysis=(...args)=>{const out=originalShow(...args);refill();return out;};
 // Distribution invokes this.pick(id) when a TimeSeries graph point is clicked.
 // Store the exact row, including its source System, rather than relying on the
 // current global timeline (which may refer to a different System).
 if(ctrl.analysisPlot){const oldPick=ctrl.analysisPlot.pick;ctrl.analysisPlot.pick=id=>{
  const row=ctrl.analysisRows?.find(r=>r.id===id),m=frameMeta(row);
  if(m){s.focus=m.sid;choose(m,false);}
  return oldPick?.(id);
 };}
 refill();
}
function settleSomaLayout142(ctrl){
 const root=ctrl.root,s=ctrl.s,workflow=root.querySelector('.soma-workflow141');
 if(workflow){
  const blocks={};for(const child of workflow.children)if(child.dataset?.flow132)blocks[child.dataset.flow132]=child;
  for(const key of ['add','selection','compute','export'])if(blocks[key])workflow.append(blocks[key]);
  const plugins=root.querySelector('.extension-tools');
  if(plugins&&blocks.add&&!blocks.add.contains(plugins))blocks.add.prepend(plugins);
  const builtin=blocks.compute?.querySelector('#somaAnalysisKind')?.closest('.section');
  const info=make('p','soma-sequence-note142','Sequence analyses: Add analysis → Templates / Import Python code. Structure-specific trajectory computations are available under Structure.');
  if(blocks.compute)blocks.compute.prepend(info);
  const nav=root.querySelector('.soma-analysis-nav141');
  const apply=()=>{
   const sequence=s.analysisContext141==='sequence';
   root.classList.toggle('soma-sequence-context142',sequence);
   info.hidden=!sequence;
   if(builtin)builtin.hidden=sequence;
  };
  nav?.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>queueMicrotask(apply),{signal:ctrl.signal}));
  apply();
 }
 const timeline=root.querySelector('.center > .timeline');
 if(timeline){timeline.classList.add('timeline-fixed142');root.querySelector('.center')?.append(timeline);}
}
export function enhanceSomaTO142(ctrl){
 ctrl.root.classList.add('somato142');
 installSomaVisibility142(ctrl);
 fixSomaProgress142(ctrl);
 installSomaParameters142(ctrl);
 hideSomaInternalMetrics142(ctrl);
 installSomaFrames142(ctrl);
 settleSomaLayout142(ctrl);
}
