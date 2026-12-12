/* 1.0.23 workbench: one left inspector; separate linked sequence/structure
   analyses; independent alignment and visible-sequence targets. */
import {$,api,esc,toast,download} from './common.js';
import * as dialogs from './core/dialogs.js';
import {Distribution,label} from './plot.js';
import {metricColor} from './geometry.js';
import {enhanceImport121} from './import121.js';
import {enhancePore121} from './pore121.js';
const el=(tag,cls,html='')=>{const n=document.createElement(tag);n.className=cls;n.innerHTML=html;return n};
const safe=fn=>(...a)=>Promise.resolve().then(()=>fn(...a)).catch(e=>{if(e.name!=='AbortError')toast(e.message)});
const uniq=a=>[...new Set(a)];
export function enhanceShowGUN121(ctrl){
 const s=ctrl.s,work=ctrl.root.querySelector('.workbench'),center=ctrl.root.querySelector('.center'),left=ctrl.root.querySelector('.sidebar'),right=ctrl.root.querySelector('.compute-sidebar'),toolbar=center.querySelector('.toolbar'),viewport=center.querySelector('.viewport');
 const first=!s.layout121;s.layout121=true;work.classList.add('showgun121');
 if(first){s.sequenceActive=true;s.mode='split';s.analysisDomains121={sequence:true,structure:false};s.suiteTab120='';}
 s.analysisDomains121??={sequence:true,structure:false};s.sequenceAxes121??=['sequence_length'];s.hiddenChains121??={};s.sequenceTargetMode121??='picked';s.sequenceTargets121??=[];s.alignTargets121??={};s.sidebarTab121??='data';s.analysisInspector121??='sequence';s.galleryLayout117='native';s.analysisCollapsed114=true;
 ctrl.galleryAxisSpec117=()=>null;ctrl.refreshGalleryAxisUI117=()=>{};
 $('toggleAnalysis114')?.remove();$('galleryAxes117')?.remove();$('galleryXYZ117')?.remove();$('galleryNative117')?.remove();
 // Keep the original Data DOM and listeners. Move inspector sections, not clones.
 const nav=el('nav','inspector-tabs121','<button data-inspector="data">Data</button><button data-inspector="display">Display</button><button data-inspector="analysis">Analysis</button>');
 const data=el('div','inspector-pane121 data-pane121'),display=el('div','inspector-pane121'),analysis=el('div','inspector-pane121');
 data.id='dataPane121';display.id='displayPane121';analysis.id='analysisPane121';
 for(const n of [...left.children])data.append(n);left.replaceChildren(nav,data,display,analysis);
 const analysisNav=el('div','analysis-inspector-tabs121','<button data-analysis-inspector="sequence">Sequence</button><button data-analysis-inspector="structure">Structure</button>');
 const seqTools=el('div','sequence-tools121'),strTools=el('div','structure-tools121');analysis.append(analysisNav,seqTools,strTools);
 const migrated=[];
 for(const n of [...right.children]){
  n.hidden=false;migrated.push(n);n.classList.remove('structure-analysis-only107','sequence-analysis-only107');
  if(n.querySelector('#representation,#sidechains,#showResidues'))display.append(n);
  else if(n.classList.contains('seq-options'))seqTools.append(n);
  else if(n.querySelector('#exportZip'))data.append(n);
  else if(n.id==='sequenceConsensus107')seqTools.append(n);
  else strTools.append(n);
 }
 right.hidden=true;right.classList.add('empty-inspector121');
 const actionPane=el('section','section','<h4>Sequence analysis</h4><p>Use the tabs below the view to choose Metrics, CLANS, Sequence logo or Ensemble. Options for the active tab appear here.</p>');seqTools.prepend(actionPane);
 const suite=center.querySelector('.suite-pane120');
 for(const n of [...suite.children])if(!n.classList.contains('suite-body120')&&!n.classList.contains('suite-heading120')&&!n.classList.contains('suite-note120'))seqTools.append(n);
 // The main view row has one stable Sequence/Structure divider.
 const seqButton=$('sequenceMode'),compare=toolbar.querySelector('[data-view="split"]'),overlay=toolbar.querySelector('[data-view="overlay"]'),gallery=toolbar.querySelector('[data-view="gallery"]');
 for(const n of [seqButton,compare,overlay,gallery])if(n)n.remove();
 const sep=el('span','view-separator121','|');sep.setAttribute('aria-hidden','true');
 seqButton.textContent='Sequence';compare.textContent='Structure compare';overlay.textContent='Structure overlay';gallery.textContent='3D gallery';
 toolbar.prepend(seqButton,sep,compare,overlay,gallery);toolbar.classList.add('main-views121');
 // Analysis dock: each side has its own plot/axes; both active means 50:50.
 const dock=el('section','analysis-dock121');dock.id='analysisDock121';dock.style.height=(s.analysisHeight121||300)+'px';
 const domainBar=el('nav','domain-bar121','<span>ANALYSIS</span><button id="sequenceDomain121">Sequence</button><button id="structureDomain121">Structure</button><span class="grow"></span><small id="linkedCount121">Linked by design ID</small>');
 const columns=el('div','analysis-columns121'),seqPane=el('section','analysis-side121 sequence-analysis121'),strPane=el('section','analysis-side121 structure-analysis121');seqPane.id='sequenceAnalysis121';strPane.id='structureAnalysis121';
 const seqTabs=el('nav','sequence-analysis-tabs121','<button id="sequenceMetricsTab121">Metrics</button>');
 for(const n of toolbar.querySelectorAll('[data-suite-tab120]'))seqTabs.append(n);
 const metrics=el('div','sequence-metrics121','<div class="metric-axes121"><label>X<select id="sequenceX121"></select></label><label>Y<select id="sequenceY121"></select></label><button id="sequencePlotPNG121">PNG</button></div><div class="sequence-plot-holder121"><canvas id="sequencePlot121"></canvas></div>');
 const graph=$('plotPanel');graph.style.height='';graph.hidden=false;
 seqPane.append(seqTabs,metrics,suite);strPane.append(el('div','structure-domain-title121','STRUCTURE / SCORES'),graph);columns.append(seqPane,strPane);dock.append(domainBar,columns);
 const divider=el('div','analysis-divider121');divider.setAttribute('role','separator');divider.setAttribute('aria-label','Resize analysis area');divider.tabIndex=0;
 $('plotResize')?.remove();center.append(divider,dock);
 /* r7: the dock height is clamped to the space the rest of the column can really give up (viewport/ribbons have minimum sizes),
    the preference (s.analysisHeight121) is kept separate from the applied height, and a drag is always released
    (pointerup / pointercancel / lostpointercapture / blur / buttons==0). Listeners are bound once per controller (ctrl.signal). */
 const dockMin=()=>parseFloat(getComputedStyle(dock).minHeight)||150;
 const dockMax=()=>{let fixed=6;for(const k of center.children){if(k===dock||k===divider)continue;const cs=getComputedStyle(k);if(cs.display==='none'||cs.position==='absolute')continue;fixed+=(parseFloat(cs.flexShrink)>0&&cs.minHeight!=='auto')?(parseFloat(cs.minHeight)||0):k.offsetHeight}return Math.max(dockMin(),center.clientHeight-fixed)};
 const defaultDock=()=>Math.round(Math.min(640,Math.max(300,innerHeight*(innerHeight<700?.6:.52))));
 const clampDock=h=>Math.max(dockMin(),Math.min(dockMax(),h));
 ctrl.dockInfo121=()=>({min:dockMin(),max:dockMax(),pref:s.analysisHeight121,dragging:!!drag,h:dock.getBoundingClientRect().height,ch:center.clientHeight});
 function applyDock(){if(dock.classList.contains('domains-off124'))return;center.classList.toggle('r7-compact',center.clientHeight<560);dock.style.height=clampDock(s.analysisHeight121||defaultDock())+'px';resizePlots()}
 let drag=null;
 const endDrag=commit=>{if(!drag)return;const id=drag.id;drag=null;divider.classList.remove('dragging');try{divider.releasePointerCapture(id)}catch(e){}if(commit)ctrl.changed()};
 divider.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();endDrag(false);drag={id:e.pointerId,y:e.clientY,h:dock.getBoundingClientRect().height};divider.setPointerCapture(e.pointerId);divider.classList.add('dragging')},{signal:ctrl.signal});
 divider.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;if(e.buttons===0){endDrag(true);return}s.analysisHeight121=clampDock(drag.h+drag.y-e.clientY);applyDock()},{signal:ctrl.signal});
 for(const t of ['pointerup','pointercancel','lostpointercapture'])divider.addEventListener(t,()=>endDrag(true),{signal:ctrl.signal});
 window.addEventListener('blur',()=>endDrag(true),{signal:ctrl.signal});
 divider.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();s.analysisHeight121=clampDock(dock.getBoundingClientRect().height+(e.key==='ArrowUp'?25:-25));applyDock();ctrl.changed()}},{signal:ctrl.signal});
 ctrl.applyDock121=applyDock;
 {const mo=new MutationObserver(()=>{if(!dock.style.height&&!center.classList.contains('demo-dock-right'))applyDock()});mo.observe(dock,{attributes:true,attributeFilter:['style']});ctrl.signal.addEventListener('abort',()=>mo.disconnect())}
 {const ro=new ResizeObserver(()=>applyDock());ro.observe(center);const rb=$('viewRibbons121');if(rb)ro.observe(rb);ctrl.signal.addEventListener('abort',()=>ro.disconnect())}
 function resizePlots(){ctrl.viewer.request();ctrl.sequenceGrid113?.draw();ctrl.plot.draw();seqPlot.draw();ctrl.suite120?.draw();}
 function domains(){
  const none=!s.analysisDomains121.sequence&&!s.analysisDomains121.structure;
  seqPane.hidden=!s.analysisDomains121.sequence;strPane.hidden=!s.analysisDomains121.structure;columns.hidden=none;dock.classList.toggle('domains-off124',none);
  columns.classList.toggle('paired121',!seqPane.hidden&&!strPane.hidden);
  $('sequenceDomain121').classList.toggle('active',!seqPane.hidden);$('structureDomain121').classList.toggle('active',!strPane.hidden);requestAnimationFrame(resizePlots);
 }
 $('sequenceDomain121').onclick=()=>{s.analysisDomains121.sequence=!s.analysisDomains121.sequence;domains();ctrl.changed()};$('structureDomain121').onclick=()=>{s.analysisDomains121.structure=!s.analysisDomains121.structure;domains();ctrl.changed()};
 function inspector(tab){s.sidebarTab121=tab;data.hidden=tab!=='data';display.hidden=tab!=='display';analysis.hidden=tab!=='analysis';nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.inspector===tab));ctrl.renderList();ctrl.changed();}
 function inspectorDomain(domain){s.analysisInspector121=domain;seqTools.hidden=domain!=='sequence';strTools.hidden=domain!=='structure';analysisNav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.analysisInspector===domain));}
 nav.querySelectorAll('button').forEach(b=>b.onclick=()=>{inspector(b.dataset.inspector);if(b.dataset.inspector==='display')renderChains()});analysisNav.querySelectorAll('button').forEach(b=>b.onclick=()=>inspectorDomain(b.dataset.analysisInspector));
 ctrl.setInspector121=inspector;ctrl.setDomains121=domains;
 ctrl.onSuiteOpen121=m=>{s.sequencePanel121=m;metrics.hidden=true;suite.hidden=false;s.analysisDomains121.sequence=true;$('sequenceMetricsTab121').classList.remove('active');inspectorDomain('sequence');inspector('analysis');domains();};
 $('sequenceMetricsTab121').onclick=()=>{ctrl.suite120.leave();ctrl.esmLeave140?.();ctrl.seqView140.consensus=false;ctrl.seqView140.bump();s.sequencePanel121='metrics';ctrl.root.querySelectorAll('[data-suite-controls]').forEach(e=>e.hidden=true);metrics.hidden=false;$('sequenceMetricsTab121').classList.add('active');s.analysisDomains121.sequence=true;domains();refreshSequencePlot();ctrl.seqView140.reconcile();ctrl.changed()};
 function plotRows(){return ctrl.values().map(r=>{const seq=ctrl.sequenceRowMap113?.get(r.id);return {...r,sequence_length:r.protein_residues||r.residues,...(seq?{consensus_distance:seq.consensus_distance,reference_distance:seq.reference_distance}:{})}})}
 const seqPlot=new Distribution($('sequencePlot121'),id=>link([id],true),bounds=>brush(bounds));ctrl.sequencePlot121=seqPlot;seqPlot.setSelectionColorOnly?.(true);
 function brush(bounds){const allowed=new Set(ctrl.filtered.map(r=>r.id));const ids=plotRows().filter(r=>allowed.has(r.id)&&Object.entries(bounds).every(([k,b])=>Number.isFinite(r[k])&&r[k]>=b[0]&&r[k]<=b[1])).map(r=>r.id);link(ids,false)}
 ctrl.plot.filter=brush;
 function refreshSequencePlot(){
  if(ctrl.closed||seqPane.hidden||metrics.hidden)return;const rows=plotRows(),keys=new Set(['sequence_length']);
  for(const r of rows)for(const [k,v] of Object.entries(r))if(Number.isFinite(v)&&!['atoms','residues','protein_residues'].includes(k))keys.add(k);
  for(const [i,id] of ['sequenceX121','sequenceY121'].entries()){
   const sel=$(id),list=[...keys].sort();sel.innerHTML=(i?'<option value="">None / 1D</option>':'')+list.map(k=>`<option value="${esc(k)}">${esc(label(k))}</option>`).join('');sel.value=list.includes(s.sequenceAxes121[i])?s.sequenceAxes121[i]:i?'':'sequence_length';
  }
  s.sequenceAxes121=[$('sequenceX121').value,$('sequenceY121').value].filter(Boolean);seqPlot.set(rows,s.sequenceAxes121,ctrl.filtered.map(r=>r.id),ctrl.selected,'identity',ctrl.identityColor133||null);
  $('linkedCount121').textContent=window.DEMO_R5?`${ctrl.selected.size.toLocaleString()} models / ${new Set([...ctrl.selected].map(id=>window.DEMO_R5.groupKey(ctrl,id))).size.toLocaleString()} sequences picked`:ctrl.selected.size.toLocaleString()+' picked / linked by design ID';
 }
 for(const id of ['sequenceX121','sequenceY121'])$(id).onchange=()=>{s.sequenceAxes121=[$('sequenceX121').value,$('sequenceY121').value].filter(Boolean);refreshSequencePlot();ctrl.changed()};
 $('sequencePlotPNG121').onclick=()=>downloadCanvas();
 function downloadCanvas(){$('sequencePlot121').toBlob(b=>b&&download(b,'ShowGN_sequence_plot.png'),'image/png')}
 const oldRefreshPlot=ctrl.refreshPlot.bind(ctrl);ctrl.refreshPlot=()=>{oldRefreshPlot();refreshSequencePlot()};
 // Keep the two bottom strips simultaneously; they control different states.
 const sequenceBox=$('sequencePanel'),alignBox=center.querySelector('.alignment-strip-panel110');
 const ribbons=el('section','view-ribbons121');ribbons.id='viewRibbons121';center.insertBefore(ribbons,divider);
 const stripTitle=sequenceBox.querySelector('.sequence-title b');if(stripTitle)stripTitle.textContent='Pick up position';
 const selectedView=el('section','selected-sequences121','<div class="sequence-title"><b>Sequence view</b><label>Targets<select id="sequenceTargetsMode121"><option value="picked">Picked IDs</option><option value="focused">Focused ID</option><option value="custom">Choose IDs</option></select></label><button id="chooseSequenceTargets121">Choose</button><span class="grow"></span><button id="sequencePrev121">Previous</button><small id="sequencePage121"></small><button id="sequenceNext121">Next</button></div><div id="sequenceRows121"></div>');
 ribbons.append(sequenceBox,selectedView);if(alignBox)ribbons.append(alignBox);s.sequencePage121=0;
 if(alignBox){
  const title=alignBox.querySelector('.sequence-title'),label=el('label','align-target-label121','Target<select id="alignTarget121"></select>');title.append(label);alignBox.hidden=false;
  $('alignTarget121').onchange=safe(async()=>{const id=$('alignTarget121').value;if(!id)return;s.alignTargets121[s.reference]=[...(s.alignResidues||[])];await ctrl.setReference(id);s.alignResidues=[...(s.alignTargets121[id]||[])];s.fit=s.alignResidues.join(';')||'all';$('fitResidues').value=s.fit;ctrl.fitCache114.clear();await ctrl.sequence();await ctrl.rebuild(false);ctrl.changed()});
 }
 $('sequenceTargetsMode121').value=s.sequenceTargetMode121;
 $('sequenceTargetsMode121').onchange=()=>{s.sequenceTargetMode121=$('sequenceTargetsMode121').value;s.sequencePage121=0;renderSequences();ctrl.changed()};
 $('chooseSequenceTargets121').onclick=()=>{
  const ids=uniq([...ctrl.selected,...s.sequenceTargets121,s.focus].filter(id=>ctrl.byId?.has(id))).slice(0,200),selected=new Set(s.sequenceTargets121);
  $('dialogBody').innerHTML='<h2>Sequence view targets</h2><p>Only checked IDs are shown below the view. This does not change the analysis population or structure picks.</p><div id="targetList121"></div><button id="setTargets121" class="primary">Apply</button>';
  for(const id of ids){const row=el('label','target-choice121');const check=document.createElement('input');check.type='checkbox';check.value=id;check.checked=selected.has(id);row.append(check,document.createTextNode(ctrl.byId.get(id).name));$('targetList121').append(row)}
  if(!ids.length)$('targetList121').textContent='Pick designs from Data or a plot first.';
  $('setTargets121').onclick=()=>{s.sequenceTargets121=[...$('targetList121').querySelectorAll('input:checked')].map(e=>e.value);s.sequenceTargetMode121='custom';$('sequenceTargetsMode121').value='custom';s.sequencePage121=0;$('dialog').close();renderSequences();ctrl.changed()};$('dialog').showModal();
 };
 $('sequencePrev121').onclick=()=>{s.sequencePage121=Math.max(0,s.sequencePage121-1);renderSequences()};$('sequenceNext121').onclick=()=>{s.sequencePage121++;renderSequences()};
 function targets(){return (s.sequenceTargetMode121==='custom'?s.sequenceTargets121:s.sequenceTargetMode121==='focused'?[s.focus]:[...ctrl.selected]).filter(id=>ctrl.byId?.has(id));}
 let sequenceRevision=0;
 async function renderSequences(){
  if(ctrl.renderRibbons126)return ctrl.renderRibbons126();
  if(ctrl.closed||s.sequenceActive)return;const rev=++sequenceRevision,ids=targets(),pages=Math.max(1,Math.ceil(ids.length/6));s.sequencePage121=Math.min(s.sequencePage121,pages-1);
  const shown=ids.slice(s.sequencePage121*6,(s.sequencePage121+1)*6);$('sequencePage121').textContent=ids.length?`${s.sequencePage121+1}/${pages} / ${ids.length} IDs`:'No targets';$('sequencePrev121').disabled=!s.sequencePage121;$('sequenceNext121').disabled=s.sequencePage121>=pages-1;
  const holder=$('sequenceRows121');holder.replaceChildren();
  for(const id of shown){
   const detail=await ctrl.detail(id);if(ctrl.closed||rev!==sequenceRevision)return;
   const row=ctrl.sequenceRowMap113?.get(id),rs=detail.residue_table,indices=row?.residue_indices;
   const letters=row?.sequence||rs.filter(r=>r.protein).map(r=>r.one).join('');
   const color=metricColor(ctrl.rowIndex114?.get(id)||0,'cluster').map(x=>Math.round(x*255));
   const line=el('div','sequence-id-row121');line.dataset.modelId=id;line.style.setProperty('--id-color',`rgb(${color.join(',')})`);
   const name=el('button','sequence-id-name121',esc(detail.name));name.title=detail.name;name.onclick=safe(()=>ctrl.pick(id,false));
   const strip=el('div','sequence-id-letters121');
   for(let j=0;j<letters.length;j++){
    const b=document.createElement('button');b.textContent=letters[j];b.className='aa-letter121'+(s.focusColumns113.includes(j)?' active':'');b.dataset.column=j;
    const r=indices&&Number.isInteger(indices[j])?rs[indices[j]]:null;b.title=detail.name+(r?` / ${r.chain}:${r.auth}${r.ins||''}`:'')+` / column ${j+1}`;
    b.onclick=e=>{let cols;if(e.shiftKey&&Number.isInteger(s.sequenceAnchor121)){const a=Math.min(j,s.sequenceAnchor121),z=Math.max(j,s.sequenceAnchor121);cols=Array.from({length:z-a+1},(_,i)=>i+a)}else if(e.ctrlKey||e.metaKey){const set=new Set(s.focusColumns113);set.has(j)?set.delete(j):set.add(j);cols=[...set];}else cols=[j];s.sequenceAnchor121=j;ctrl.focusColumns113(cols,true);renderSequences();};strip.append(b);
   }
   line.append(name,strip);holder.append(line);
  }
  updateAlignChoices();syncSequenceScroll121();
 }
 let syncingSequenceScroll121=false;
 ribbons.addEventListener('scroll',e=>{const strip=e.target.closest?.('.sequence,.sequence-id-letters121');if(!strip||syncingSequenceScroll121)return;syncingSequenceScroll121=true;for(const other of [sequenceBox.querySelector('.sequence'),...ribbons.querySelectorAll('.sequence-id-letters121')].filter(Boolean))if(other!==strip)other.scrollLeft=strip.scrollLeft;requestAnimationFrame(()=>syncingSequenceScroll121=false);},{capture:true,signal:ctrl.signal,passive:true});
 function syncSequenceScroll121(){const strips=[sequenceBox.querySelector('.sequence'),...ribbons.querySelectorAll('.sequence-id-letters121')].filter(Boolean),x=strips.find(x=>x.scrollLeft)?.scrollLeft||0;for(const strip of strips)strip.scrollLeft=x;}
 function updateAlignChoices(){if(ctrl.renderRibbons126)return;const sel=$('alignTarget121');if(!sel)return;const ids=uniq([...ctrl.selected,s.reference,s.focus].filter(id=>ctrl.byId?.get(id)?.atoms>0));sel.innerHTML=ids.map(id=>`<option value="${id}">${esc(ctrl.byId.get(id).name)}</option>`).join('');sel.value=s.reference||ids[0]||'';sel.disabled=!ids.length;alignBox.hidden=false;}
 // Chain-level visibility belongs to a selected structure ID, not a shared mask.
 const chains=el('section','section chains121','<h3>Chains</h3><label>Structure ID<select id="chainTarget121"></select></label><div class="row"><button id="chainsAll121">All on</button><button id="chainsNone121">All off</button></div><div id="chainChoices121"></div>');display.prepend(chains);
 let chainRevision=0,chainNames=[];
 async function renderChains(){
  if(ctrl.closed||s.globalDisplay126)return;const rev=++chainRevision,ids=uniq([s.chainTarget121,s.focus,...ctrl.selected,s.reference].filter(id=>ctrl.byId?.get(id)?.atoms>0));
  const select=$('chainTarget121');select.innerHTML=ids.map(id=>`<option value="${id}">${esc(ctrl.byId.get(id).name)}</option>`).join('');s.chainTarget121=ids.includes(s.chainTarget121)?s.chainTarget121:ids[0];select.value=s.chainTarget121||'';select.disabled=!ids.length;
  const h=$('chainChoices121');h.replaceChildren();if(!ids.length){h.textContent='Pick a structure to control its chains.';return;}
  const id=s.chainTarget121,d=await ctrl.detail(id);if(ctrl.closed||rev!==chainRevision)return;chainNames=uniq(d.residue_table.map(r=>r.chain));const hidden=new Set(s.hiddenChains121[id]||[]);
  for(const chain of chainNames){const line=el('label','chain-choice121');const check=document.createElement('input');check.type='checkbox';check.checked=!hidden.has(chain);check.dataset.chain=chain;line.append(check,document.createTextNode('Chain '+(chain||'(blank)')));check.onchange=safe(async()=>{const set=new Set(s.hiddenChains121[id]||[]);check.checked?set.delete(chain):set.add(chain);s.hiddenChains121[id]=[...set];ctrl.meshCache114.clear();await ctrl.rebuild(false);ctrl.changed()});h.append(line);}
 }
 $('chainTarget121').onchange=()=>{s.chainTarget121=$('chainTarget121').value;renderChains()};
 const allChains=off=>safe(async()=>{if(!s.chainTarget121)return;s.hiddenChains121[s.chainTarget121]=off?[...chainNames]:[];ctrl.meshCache114.clear();await ctrl.rebuild(false);renderChains();ctrl.changed()});$('chainsAll121').onclick=allChains(false);$('chainsNone121').onclick=allChains(true);
 // Groups saved in workspace storage, with stable scope keys in every analysis.
 const oldGroups=$('groupName')?.closest('.group-manager')?.parentElement;if(oldGroups)oldGroups.remove();
 const groupBox=el('section','section saved-groups121','<h3>Selection groups</h3><div class="row"><input id="groupName121" placeholder="Group name"><button id="saveGroup121">Save picked</button></div><div id="groups121"></div><small>Saved IDs can be reused in Sequence, Structure and Ensemble analysis scopes.</small>');analysis.prepend(groupBox);
 let groups=[];const originalTarget=ctrl.targetIds.bind(ctrl);ctrl.targetIds=(scope=s.scope)=>String(scope).startsWith('group:')?(groups.find(g=>g.id===scope.slice(6))?.ids||[]).filter(id=>ctrl.byId?.has(id)):originalTarget(scope);
 function scopeOptions(){for(const id of ['computeScope','suiteScope120','seqScope','exportScope']){const select=$(id);if(!select)continue;const old=select.value;select.querySelectorAll('option[data-group121]').forEach(e=>e.remove());for(const g of groups){const o=document.createElement('option');o.value='group:'+g.id;o.textContent='Group: '+g.name+' ('+g.ids.length+')';o.dataset.group121='1';select.append(o)}if([...select.options].some(o=>o.value===old))select.value=old;}}
 async function loadGroups(){if(!s.groupsMigrated121){const remote=(await api('/api/groups121')).groups;for(const g of s.savedGroups||[]){const ids=(g.ids||[]).filter(id=>ctrl.byId?.has(id));if(ids.length&&!remote.some(r=>r.name===g.name&&JSON.stringify(r.ids)===JSON.stringify(ids)))await api('/api/groups121',{name:g.name||'Previous group',ids});}s.groupsMigrated121=true;}groups=(await api('/api/groups121')).groups.map(g=>({...g,ids:g.available_ids}));s.savedGroups=groups;const h=$('groups121');h.replaceChildren();for(const g of groups){const row=el('div','saved-group-row121'),b=el('button','grow',esc(g.name)+' <small>'+g.ids.length+'</small>'),use=el('button','','Use'),kill=el('button','','Delete');b.onclick=()=>link(g.ids);use.onclick=()=>{for(const id of ['computeScope','suiteScope120','seqScope'])if($(id))$(id).value='group:'+g.id;s.scope='group:'+g.id;s.sequenceAnalysisScope111=s.scope;ctrl.sequenceCache113=null;if(s.sequenceActive)ctrl.renderSequenceGrid().catch(e=>toast(e.message));toast('Analysis target: '+g.name);ctrl.changed()};kill.onclick=safe(async()=>{if(!await dialogs.confirm({title:'Delete saved group?',message:'Delete saved group "'+g.name+'"? Loaded designs are not deleted. This cannot be undone.',confirm:'Delete group',danger:true}))return;await api('/api/groups121/'+g.id,undefined,{method:'DELETE'});await loadGroups()});row.append(b,use,kill);h.append(row)}scopeOptions();}
 ctrl.reloadGroups127=loadGroups;
 $('saveGroup121').onclick=safe(async()=>{await api('/api/groups121',{name:$('groupName121').value.trim(),ids:[...ctrl.selected]});$('groupName121').value='';await loadGroups();ctrl.changed()});
 async function link(ids,toggle=false){api('/api/operations121',{module:'showgun',action:'Select designs',detail:ids.length+' IDs / '+ids.slice(0,12).join(', ')+(ids.length>12?' ...':'')}).catch(()=>{});if(!toggle)ctrl.selected.clear();for(const id of ids)if(ctrl.byId.has(id)){if(toggle&&ctrl.selected.has(id))ctrl.selected.delete(id);else ctrl.selected.add(id)}if(ids.length)s.focus=ids[0];ctrl.viewer.setSelection(ctrl.selected);ctrl.renderList();ctrl.refreshPlot();await ctrl.rebuild(false);ctrl.sync121();ctrl.changed();}
 ctrl.linkSelection121=link;
 ctrl.onLinkedSelection121=()=>{ctrl.rebuild(false).then(()=>ctrl.sync121()).catch(e=>toast(e.message))};
 ctrl.onSequenceResult121=()=>{s.analysisDomains121.sequence=true;domains();ctrl.sync121()};
 ctrl.onStructureResult121=()=>{s.analysisDomains121.structure=true;domains();};
 const oldResult=ctrl.applyResult.bind(ctrl);ctrl.applyResult=async(r,...a)=>{const v=await oldResult(r,...a);s.galleryLayout117='native';if(!String(r.mode||'').endsWith('.sequence'))ctrl.onStructureResult121(r);ctrl.sync121();return v};
 const oldUI=ctrl.sequenceUI.bind(ctrl);ctrl.sequenceUI=()=>{oldUI();for(const n of migrated)n.hidden=false;right.hidden=true;center.classList.remove('suite-active120');inspectorDomain(s.analysisInspector121);domains();};
 ctrl.updateCompareBands115=()=>{$('compareBands115')?.replaceChildren();if($('compareBands115'))$('compareBands115').hidden=true;};ctrl.updateComparePicked114=()=>{if($('comparePicked114'))$('comparePicked114').hidden=true;ctrl.updateCompareBands115();};
 const oldSeq=ctrl.sequence.bind(ctrl);ctrl.sequence=async(...a)=>{const v=await oldSeq(...a);renderSequences();return v};
 const oldGrid=ctrl.renderSequenceGrid.bind(ctrl);ctrl.renderSequenceGrid=async(...a)=>{const v=await oldGrid(...a);refreshSequencePlot();renderSequences();return v};
 const oldPick=ctrl.pick.bind(ctrl);ctrl.pick=async(...a)=>{const v=await oldPick(...a);ctrl.sync121();return v};
 const oldSelection=ctrl.refreshSelection.bind(ctrl);ctrl.refreshSelection=async(...a)=>{const v=await oldSelection(...a);ctrl.sync121();return v};
 const oldSwitch=ctrl.switchView114.bind(ctrl);ctrl.switchView114=async(mode)=>{s.galleryLayout117='native';const v=await oldSwitch(mode);ctrl.sequenceUI();ribbons.hidden=!!s.sequenceActive;renderSequences();return v};
 ctrl.sync121=()=>{if(ctrl.closed)return;ribbons.hidden=!!s.sequenceActive;refreshSequencePlot();renderSequences().catch(e=>toast(e.message));updateAlignChoices();};
 const oldInit=ctrl.init.bind(ctrl);ctrl.init=async()=>{await oldInit();await loadGroups();if(s.sequencePanel121&&s.sequencePanel121!=='metrics')await ctrl.suite120.open(s.sequencePanel121);else $('sequenceMetricsTab121').click();ctrl.sequenceUI();inspector(s.sidebarTab121);ctrl.sync121();};
 ctrl.onDispose(()=>{sequenceRevision++;chainRevision++;seqPlot.dispose()});
 enhanceImport121(ctrl,data);enhancePore121(ctrl,false);
 metrics.hidden=false;suite.hidden=true;$('sequenceMetricsTab121').classList.add('active');inspector(s.sidebarTab121);inspectorDomain(s.analysisInspector121);domains();
}
