/* IkkiTosen 1.0.38: ShowGN analysis-domain cleanup + Fast Pore wiring;
   SomaTO compact load/display UI, faster playback, robust protein aliases,
   analysis export, fixed progress placement and collapsible left inspector. */
import {$,api,toast,runJob,makeJobUI,uploadFiles,download,status} from './common.js';
import {decode,metricColor} from './geometry.js';
import {fitPackets,fitPairs} from './fit.js';
import {colorSpec as colorSpecFor} from './somato/color.js';
const safe=f=>(...a)=>Promise.resolve().then(()=>f(...a)).catch(e=>{if(e?.name!=='AbortError')toast(e?.message||String(e))});
const el=(tag,cls='',html='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(html)n.innerHTML=html;return n};
const rgbForIndex=i=>metricColor(Math.max(0,i),'cluster',0,7).map(v=>Math.round(Math.max(0,Math.min(1,v))*255));
const hexForIndex=i=>'#'+rgbForIndex(i).map(x=>x.toString(16).padStart(2,'0')).join('');

export function enhanceShowGN138(ctrl){
 const root=ctrl.root,s=ctrl.s;root.classList.add('release138','showgn138');
 fixShowGNSequenceSelection138(ctrl);
 fixShowGNAnalysisDomains138(ctrl);
 limitShowGNMetadata138(ctrl);
 limitShowGNSequenceAnalysis138(ctrl);
 reinforceFastPore138(ctrl);
 installShowGNHotfix139(ctrl);installShowGNHotfix140(ctrl);
}

function fixShowGNSequenceSelection138(ctrl){
 const root=ctrl.root,s=ctrl.s;
 root.querySelector('#sequenceAll137')?.remove();root.querySelector('#sequenceAlignOther137')?.remove();root.querySelector('#alignOtherInFit137')?.remove();
 const title=root.querySelector('.selected-sequences121 .sequence-title');
 if(title&&!root.querySelector('#sequenceAll138')){
  const all=el('button');all.id='sequenceAll138';all.type='button';
  const align=el('button');align.id='sequenceAlignOther138';align.type='button';
  const paint=()=>{const ids=ctrl.rows.map(r=>r.id),on=ids.length>0&&ids.every(id=>ctrl.selected.has(id));all.classList.toggle('active',on);all.setAttribute('aria-pressed',String(on));all.textContent='All '+(on?'ON':'OFF');align.classList.toggle('active',!!s.alignUnselected136);align.setAttribute('aria-pressed',String(!!s.alignUnselected136));align.textContent='Align non-selected '+(s.alignUnselected136?'ON':'OFF');};
  all.onclick=safe(async()=>{const ids=ctrl.rows.map(r=>r.id),on=ids.length>0&&ids.every(id=>ctrl.selected.has(id));for(const id of ids)on?ctrl.selected.delete(id):ctrl.selected.add(id);s.sequenceTargetMode121='picked';const mode=root.querySelector('#sequenceTargetsMode121');if(mode)mode.value='picked';s.sequencePage121=0;paint();ctrl.viewer?.setSelection(ctrl.selected);ctrl.renderList();ctrl.refreshPlot();await ctrl.renderRibbons126?.();ctrl.changed();});
  align.onclick=safe(async()=>{s.alignUnselected136=!s.alignUnselected136;ctrl.fitCache114?.clear();paint();await ctrl.rebuild(false);ctrl.changed();});
  const grow=title.querySelector('.grow');title.insertBefore(all,grow||null);title.insertBefore(align,grow||null);paint();
  const oldList=ctrl.renderList.bind(ctrl);ctrl.renderList=()=>{oldList();paint();};
 }
 const alignTitle=root.querySelector('.alignment-strip-panel110 .sequence-title');
 if(alignTitle&&!root.querySelector('#alignOtherInFit138')){
  const b=el('button');b.id='alignOtherInFit138';b.type='button';const paint=()=>{b.classList.toggle('active',!!s.alignUnselected136);b.textContent='Non-selected '+(s.alignUnselected136?'ON':'OFF');b.setAttribute('aria-pressed',String(!!s.alignUnselected136));};
  b.onclick=safe(async()=>{s.alignUnselected136=!s.alignUnselected136;ctrl.fitCache114?.clear();paint();const q=root.querySelector('#sequenceAlignOther138');if(q){q.classList.toggle('active',!!s.alignUnselected136);q.textContent='Align non-selected '+(s.alignUnselected136?'ON':'OFF');}await ctrl.rebuild(false);ctrl.changed();});alignTitle.append(b);paint();
 }
}

function fixShowGNAnalysisDomains138(ctrl){
 const root=ctrl.root,s=ctrl.s,seq=root.querySelector('.sequence-tools121'),str=root.querySelector('.structure-tools121');if(!seq||!str)return;
 const moveBlock=(anchor,target,before=null)=>{const n=root.querySelector(anchor);if(!n)return;const block=n.closest('.flow-block132,.sequence-compute126,.compute-export126,.section')||n;if(!target.contains(block)){before?target.insertBefore(block,before):target.append(block)}};
 const repair=()=>{
  moveBlock('#addSequence126',seq,seq.firstChild);moveBlock('#computeSequence126',seq);moveBlock('#seqData126',seq);moveBlock('#computeChosen',str);moveBlock('#structureData126',str);
  for(const n of [...str.querySelectorAll('.sequence-compute126,.sequence-export126')])seq.append(n);
  for(const id of ['computeSequence126','sequenceComputeKind126','seqData126','seqFigure126','seqPNG126']){const n=root.querySelector('#'+id);if(n&&str.contains(n))seq.append(n.closest('.flow-block132,.section')||n);}
  // Never show sequence-result history in the Structure inspector.
  const hist=root.querySelector('#analysisHistory');if(hist)hist.dataset.structureOnly138='1';
  seq.dataset.analysisDomain138='sequence';str.dataset.analysisDomain138='structure';
 };
 repair();queueMicrotask(repair);requestAnimationFrame(repair);
 const oldHistory=ctrl.renderHistory?.bind(ctrl);if(oldHistory)ctrl.renderHistory=()=>{oldHistory();const h=root.querySelector('#analysisHistory');if(!h)return;const structureKinds=new Set(['rmsd','pca','distance','pore','com','python']);[...h.children].forEach((node,i)=>{const item=s.history?.[i];if(item&&!structureKinds.has(item.kind))node.remove();});};
}

function limitShowGNMetadata138(ctrl){
 const root=ctrl.root,s=ctrl.s,allowed=['mean_plddt','ranking_score','overall_confidence'];
 const old=ctrl.variables.bind(ctrl);ctrl.variables=()=>{old();const dynamic=ctrl.profileResult110?['pore_min_A','pore_mean_A']:s.lastKind==='rmsd'?['rmsd','fit_rmsd']:s.lastKind==='pca'?['pc1','pc2']:s.lastKind==='distance'?['distance_A','dx_A','dy_A','dz_A']:[];ctrl.metricKeys=[...allowed,...dynamic.filter(k=>!allowed.includes(k))];for(const k of Object.keys(s.filters||{}))if(!ctrl.metricKeys.includes(k))delete s.filters[k];s.axes=(s.axes||[]).filter(k=>ctrl.metricKeys.includes(k)).slice(0,2);const filter=root.querySelector('#filterVariable');if(filter)filter.innerHTML=ctrl.metricKeys.map(k=>`<option value="${k}">${k==='mean_plddt'?'Mean pLDDT':k==='ranking_score'?'Ranking':k==='overall_confidence'?'Overall confidence':k.replaceAll('_',' ')}</option>`).join('');const color=root.querySelector('#colorBy');if(color){const prev=color.value;color.innerHTML='<option value="identity">Model identity</option><option value="plddt">Residue pLDDT</option>'+ctrl.metricKeys.map(k=>`<option value="${k}">${k==='mean_plddt'?'Mean pLDDT':k==='ranking_score'?'Ranking':k==='overall_confidence'?'Overall confidence':k.replaceAll('_',' ')}</option>`).join('');color.value=['identity','plddt',...ctrl.metricKeys].includes(prev)?prev:'identity';}ctrl.tabs();};
 ctrl.variables();
}

function limitShowGNSequenceAnalysis138(ctrl){
 const root=ctrl.root,s=ctrl.s,kind=root.querySelector('#sequenceComputeKind126');
 if(kind){kind.innerHTML='<option value="clans">CLANS</option><option value="logo">SequenceLogo</option><option value="consensus_diff">Consensus_diff</option>';kind.value=['clans','logo','consensus_diff'].includes(kind.value)?kind.value:'clans';}
 root.querySelector('#sequenceMetricsTab121')?.setAttribute('hidden','');root.querySelectorAll('[data-suite-tab120="ensemble"]').forEach(n=>n.hidden=true);
 const tabs=root.querySelector('.sequence-analysis-tabs121');if(tabs&&!root.querySelector('#consensusDiffTab138')){const b=el('button');b.id='consensusDiffTab138';b.textContent='Consensus_diff';b.onclick=safe(async()=>{ctrl.suite120?.leave();s.sequenceAnalysisMode='consensus_diff';const heat=root.querySelector('#heatMode110');if(heat){heat.value='consensus_diff';heat.onchange?.();}s.analysisDomains121.sequence=true;ctrl.setDomains121?.();if(!s.sequenceActive){s.sequenceActive=true;ctrl.sequenceUI();await ctrl.rebuild(false);}await ctrl.renderSequenceGrid?.();ctrl.changed();});tabs.append(b);}
 const compute=root.querySelector('#computeSequence126');if(compute){compute.onclick=safe(async()=>{const k=kind?.value||'clans';if(k==='consensus_diff'){root.querySelector('#consensusDiffTab138')?.click();return;}await ctrl.suite120?.open(k);root.querySelectorAll('[data-suite-controls]').forEach(n=>n.hidden=n.dataset.suiteControls!==k);if(k==='clans')root.querySelector('#runClans120')?.click();else root.querySelector('#runLogo120')?.click();});}
}

function reinforceFastPore138(ctrl){
 const root=ctrl.root,kind=root.querySelector('#computeKind');if(kind){for(const o of [...kind.options])if(o.value==='pore')o.textContent='Fast Pore (internal)';}
 const btn=root.querySelector('#computeChosen');if(btn){btn.onclick=safe(async()=>{const k=kind?.value;if(k!=='pore')return ctrl.compute(k);const ids=ctrl.targetIds().filter(id=>ctrl.byId.get(id)?.atoms>0);if(!ids.length)throw Error('Select at least one structure for Fast Pore');const axis=root.querySelector('[data-hole-axis]')?.value||'z',step=+(root.querySelector('[data-hole-step]')?.value||0.5),cp=root.querySelector('[data-cpoint]')?.value?.trim()||'';const body={kind:'pore',ids,language:root.querySelector('#analysisLanguage110')?.value||'vmd',selection_text:root.querySelector('#analysisSelection110')?.value||'protein',axis,step};if(cp){const a=cp.split(/[\s,]+/).map(Number);if(a.length!==3||!a.every(Number.isFinite))throw Error('Pore initial point must be x,y,z');body.cpoint=a;}await ctrl.job(await api('/api/showgun/analyze',body),r=>ctrl.newResult(r,'pore'));});}
}

export function enhanceSomaTO138(ctrl){
 const root=ctrl.root,s=ctrl.s;root.classList.add('release138','somato138');
 installSomaData138(ctrl);installSomaDisplay138(ctrl);installSomaSequence138(ctrl);installSomaProgress138(ctrl);installSomaInspectorToggle138(ctrl);installSomaAnalysisExport138(ctrl);installSomaPlayback138(ctrl);
 installSomaHotfix139(ctrl);installSomaHotfix140(ctrl);installSomaSequenceVisibility139(ctrl);
}

function somaPanes138(ctrl){const left=ctrl.root.querySelector('.sidebar'),panes=left?[...left.querySelectorAll(':scope > .soma-tab-pane136')]:[];return{left,data:panes[0],display:panes[1],analysis:panes[2]};}

function installSomaData138(ctrl){
 const root=ctrl.root,s=ctrl.s,{data}=somaPanes138(ctrl);if(!data)return;
 // release137 moved the legacy topology/trajectory path inputs inside its compact box.
 // Preserve their values before removing that box so core readControls/serialize stays valid.
 const oldSimple=data.querySelector('#somaDataSimple137'),oldTopPath=oldSimple?.querySelector('#topologyPath')?.value||s.topologyPath||'',oldTrajPath=oldSimple?.querySelector('#trajectoryPath')?.value||s.trajectoryPath||'';
 oldSimple?.remove();
 // Remove the duplicated visual Load system card, but retain the original core inputs
 // in a hidden compatibility host. Core serialization/movie code still reads these IDs.
 let compat=root.querySelector('#somaLegacyCompat138');if(!compat){compat=el('div');compat.id='somaLegacyCompat138';compat.hidden=true;root.append(compat);}
 for(const sec of [...data.querySelectorAll(':scope > .section')])if(/load system/i.test(sec.querySelector('h3,h4')?.textContent||'')){
  for(const id of ['topologyPath','trajectoryPath','systemName','loadSystem','jobBox','systemFilesInput','systemFolderInput','topologyFile','trajectoryFile']){const n=sec.querySelector('#'+id);if(n)compat.append(n);}
  sec.remove();
 }
 const ensureCompatInput=(id,value='')=>{let n=root.querySelector('#'+id);if(!n){n=el('input');n.id=id;n.value=value;compat.append(n);}return n;};
 ensureCompatInput('topologyPath',oldTopPath);ensureCompatInput('trajectoryPath',oldTrajPath);ensureCompatInput('systemName','');
 if(!root.querySelector('#loadSystem')){const b=el('button');b.id='loadSystem';compat.append(b);}
 if(!root.querySelector('#jobBox')){const j=el('div');j.id='jobBox';j.innerHTML='<progress id="jobProgress" max="1"></progress><small id="jobMessage"></small>';compat.append(j);}
 const box=el('section','section soma-data138',`<h3>Data</h3><div class="two"><button id="loadTopology138">Load Topology</button><button id="loadTrajectory138">Load Trajectory</button></div><input id="topologyFile138" type="file" hidden><input id="trajectoryFile138" type="file" hidden><div class="path-status138"><small id="topologyStatus138">Topology: not selected</small><small id="trajectoryStatus138">Trajectory: optional / not selected</small></div><label>System name<input id="systemName138" class="full" placeholder="System name"></label><button id="addSystem138" class="primary full">Add System</button>`);data.prepend(box);
 s.topologyPath138=s.topologyPath138||root.querySelector('#topologyPath')?.value||'';s.trajectoryPath138=s.trajectoryPath138||root.querySelector('#trajectoryPath')?.value||'';
 const top=box.querySelector('#topologyFile138'),traj=box.querySelector('#trajectoryFile138'),name=box.querySelector('#systemName138');
 const paint=()=>{box.querySelector('#topologyStatus138').textContent='Topology: '+(s.topologyPath138?s.topologyPath138.split(/[\\/]/).pop():'not selected');box.querySelector('#trajectoryStatus138').textContent='Trajectory: '+(s.trajectoryPath138?s.trajectoryPath138.split(/[\\/]/).pop():'optional / not selected');};
 box.querySelector('#loadTopology138').onclick=()=>top.click();box.querySelector('#loadTrajectory138').onclick=()=>traj.click();
 top.onchange=safe(async()=>{const f=top.files?.[0];top.value='';if(!f)return;const up=await uploadFiles([f],ctrl.signal);s.topologyPath138=up.files[0].path;const legacy=root.querySelector('#topologyPath');if(legacy)legacy.value=s.topologyPath138;if(!name.value)name.value=f.name.replace(/\.[^.]+$/,'');const legacyName=root.querySelector('#systemName');if(legacyName&&!legacyName.value)legacyName.value=name.value;paint();ctrl.changed();toast('Topology ready.');});
 traj.onchange=safe(async()=>{const f=traj.files?.[0];traj.value='';if(!f)return;const up=await uploadFiles([f],ctrl.signal);s.trajectoryPath138=up.files[0].path;const legacy=root.querySelector('#trajectoryPath');if(legacy)legacy.value=s.trajectoryPath138;paint();ctrl.changed();toast('Trajectory ready.');});
 box.querySelector('#addSystem138').onclick=safe(async()=>{if(!s.topologyPath138)throw Error('Load a topology first');const legacyName=root.querySelector('#systemName');if(legacyName)legacyName.value=name.value.trim();ctrl.pause();ctrl.running=true;try{status('Loading SomaTO system...');const reply=await api('/api/somato/load',{topology:s.topologyPath138,trajectory:s.trajectoryPath138||'',name:name.value.trim(),t0:0});await runJob(reply,ctrl.signal,makeJobUI);s.hidden=false;await ctrl.reload();await ctrl.requestFrame();status(`${ctrl.systems.length} SomaTO system${ctrl.systems.length===1?'':'s'} loaded.`);ctrl.changed();}finally{ctrl.running=false;}});
 paint();
}

function installSomaDisplay138(ctrl){
 const root=ctrl.root,{display}=somaPanes138(ctrl);if(!display)return;const panel=root.querySelector('#somaDisplay137');if(!panel)return;
 const custom=panel.querySelector('#renderCustom137');custom?.remove();const sel=panel.querySelector('#renderSelect137');if(sel)sel.innerHTML='<option value="protein">Protein</option><option value="backbone">Backbone</option><option value="sidechain">Sidechain</option><option value="lipid">Lipid</option><option value="water">Water</option><option value="ions">Ions</option><option value="nucleic">Nucleic</option><option value="all">All atoms</option>';
 const type=panel.querySelector('#renderType137');if(sel&&type){sel.onchange=()=>{const d={protein:'cartoon',backbone:'sticks',sidechain:'sticks',lipid:'sticks',water:'spheres',ions:'spheres',nucleic:'sticks',all:'sticks'};type.value=d[sel.value]||'sticks';};}
 const rows=panel.querySelector('#renderLayers137');const refreshRows=()=>{if(!rows)return;rows.replaceChildren();for(const [i,l] of ctrl.s.displayLayers127.entries()){if(l.component137)continue;const row=el('div','layer-row137');const c=document.createElement('input');c.type='checkbox';c.checked=l.enabled!==false;const t=el('span','grow');t.textContent=`${l.selection} / ${l.representation}`;const del=el('button');del.textContent='x';c.onchange=safe(async()=>{l.enabled=c.checked;ctrl.updateLayers127?.();await ctrl.requestFrame();ctrl.changed();});del.onclick=safe(async()=>{ctrl.s.displayLayers127.splice(i,1);refreshRows();ctrl.updateLayers127?.();await ctrl.requestFrame();ctrl.changed();});row.append(c,t,del);rows.append(row);}};
 const add=panel.querySelector('#addRender137');if(add){const fresh=add.cloneNode(true);add.replaceWith(fresh);fresh.onclick=safe(async()=>{if(ctrl.s.displayLayers127.length>=12)throw Error('At most 12 render layers.');const selection=sel.value,representation=type.value;ctrl.s.displayLayers127.push({selection,language:'vmd',representation,color:'#b78be8',colorMode:selection==='protein'?'identity':'solid',opacity:1,enabled:true,user137:true,user138:true});refreshRows();ctrl.updateLayers127?.();await ctrl.requestFrame();ctrl.changed();});}
 // Ensure only the compact Select + Render Type UI is visible for adding layers.
 panel.querySelector('h4')?.classList.add('render-heading138');refreshRows();
}

function installSomaSequence138(ctrl){
 const root=ctrl.root,s=ctrl.s,region=ctrl.sequenceRegion;if(!region)return;root.querySelector('#somaSequenceControls137')?.remove();root.querySelectorAll('.soma-all138').forEach(n=>n.remove());
 const strips=root.querySelector('#systemSequences');if(!strips)return;
 let header=root.querySelector('#somaSequenceHeader138');if(!header){header=el('div','sequence-title soma-sequence-title138','<b>Sequence view</b><button id="somaSequenceAll138">All ON</button><button id="somaSequenceAlign138">Align non-selected OFF</button><span class="grow"></span>');header.id='somaSequenceHeader138';strips.parentElement?.insertBefore(header,strips);}
 const all=header.querySelector('#somaSequenceAll138'),align=header.querySelector('#somaSequenceAlign138');
 const paint=()=>{const ids=ctrl.systems.map(x=>x.id),allOn=ids.length>0&&ids.every(id=>!(s.hiddenSequenceRows||[]).includes(id));all.classList.toggle('active',allOn);all.textContent='All '+(allOn?'ON':'OFF');all.setAttribute('aria-pressed',String(allOn));align.classList.toggle('active',!!s.alignUnselected137);align.textContent='Align non-selected '+(s.alignUnselected137?'ON':'OFF');align.setAttribute('aria-pressed',String(!!s.alignUnselected137));};
 all.onclick=safe(async()=>{const ids=ctrl.systems.map(x=>x.id),allOn=ids.length>0&&ids.every(id=>!(s.hiddenSequenceRows||[]).includes(id));s.hiddenSequenceRows=allOn?ids:[];paint();ctrl.sequenceFor(s.focus||ids[0]);await ctrl.requestFrame();ctrl.changed();});
 align.onclick=safe(async()=>{s.alignUnselected137=!s.alignUnselected137;s.align=true;const q=root.querySelector('#somaAlign');if(q)q.checked=true;paint();await ctrl.requestFrame();ctrl.changed();});
 const alignTitle=root.querySelector('.alignment-strip-panel110 .sequence-title');if(alignTitle&&!alignTitle.querySelector('#somaAlignOther138')){const b=el('button');b.id='somaAlignOther138';const p=()=>{b.classList.toggle('active',!!s.alignUnselected137);b.textContent='Non-selected '+(s.alignUnselected137?'ON':'OFF');};b.onclick=safe(async()=>{s.alignUnselected137=!s.alignUnselected137;s.align=true;p();paint();await ctrl.requestFrame();ctrl.changed();});alignTitle.append(b);p();}
 const oldSeq=ctrl.sequenceFor.bind(ctrl);ctrl.sequenceFor=id=>{oldSeq(id);for(const row of root.querySelectorAll('#systemSequences .system-sequence')){const rid=row.dataset.systemId137;row.hidden=!!rid&&(s.hiddenSequenceRows||[]).includes(rid);}paint();};paint();
}

function installSomaProgress138(ctrl){
 const root=ctrl.root,{left}=somaPanes138(ctrl);if(!left)return;root.querySelector('#somaProgress138')?.remove();
 const box=el('section','load-progress114 soma-progress138 soma-progress-global140','<div class="row spread"><strong data-phase>Ready</strong><output data-percent></output></div><progress max="1" value="0"></progress><div data-detail>Load topology / trajectory or run analysis.</div><small data-count></small>');box.id='somaProgress138';root.append(box);
 const update=(phase,detail,fraction,count='')=>{box.querySelector('[data-phase]').textContent=phase;box.querySelector('[data-detail]').textContent=detail||'';box.querySelector('[data-count]').textContent=count||'';const p=box.querySelector('progress'),o=box.querySelector('[data-percent]');if(fraction==null||!Number.isFinite(fraction)){p.removeAttribute('value');o.textContent='';}else{p.value=Math.max(0,Math.min(1,fraction));o.textContent=Math.round(p.value*100)+'%';}};
 document.addEventListener('ikki-load-progress114',e=>{if(ctrl.closed)return;const d=e.detail||{},f=d.totalBytes?d.loadedBytes/d.totalBytes:null;update('Upload',d.currentFile||'Uploading files',f,`${d.completedFiles||0} / ${d.totalFiles||0} files`);},{signal:ctrl.signal});
 document.addEventListener('ikki-task-progress126',e=>{if(ctrl.closed)return;const d=e.detail||{};update(d.status==='done'?'Complete':'Analysis / Load',d.error||d.message||d.status||'',Number.isFinite(d.progress)?d.progress:null);},{signal:ctrl.signal});
}

function installSomaInspectorToggle138(ctrl){
 const root=ctrl.root,s=ctrl.s,{left}=somaPanes138(ctrl);if(!left)return;s.leftHidden138??=false;const work=root.querySelector('.workbench'),toolbar=root.querySelector('.center .toolbar');if(!toolbar)return;let b=root.querySelector('#toggleSomaLeft138');if(!b){b=el('button');b.id='toggleSomaLeft138';toolbar.append(b);}const apply=()=>{work.classList.toggle('soma-left-hidden138',!!s.leftHidden138);left.hidden=!!s.leftHidden138;b.textContent=s.leftHidden138?'Show panel':'Hide panel';b.setAttribute('aria-expanded',String(!s.leftHidden138));requestAnimationFrame(()=>{ctrl.viewer?.request();ctrl.analysisPlot?.draw?.();});};b.onclick=()=>{s.leftHidden138=!s.leftHidden138;apply();ctrl.changed();};
 const nav=left.querySelector('.soma-left-tabs136');if(nav)for(const tab of nav.querySelectorAll('button')){const old=tab.onclick;tab.onclick=e=>{if(!s.leftHidden138&&tab.classList.contains('active')){s.leftHidden138=true;apply();ctrl.changed();return;}if(s.leftHidden138){s.leftHidden138=false;apply();}return old?.call(tab,e);};}apply();
}

function installSomaAnalysisExport138(ctrl){
 const root=ctrl.root,{analysis}=somaPanes138(ctrl);if(!analysis||analysis.querySelector('#somaExport138'))return;const box=el('section','section soma-export138','<h4>Export analysis</h4><div class="row"><button data-csv>CSV</button><button data-png>Graph PNG</button><button data-svg>Graph SVG</button></div><small>Exports the active combined multi-System analysis and the graph currently shown.</small>');box.id='somaExport138';analysis.append(box);
 const csv=()=>{const rows=ctrl.analysisRows||[];if(!rows.length)throw Error('No active analysis data');const keys=[...new Set(rows.flatMap(r=>Object.keys(r).filter(k=>['string','number','boolean'].includes(typeof r[k]))))];const q=v=>'"'+String(v??'').replaceAll('"','""')+'"';const text=[keys.map(q).join(','),...rows.map(r=>keys.map(k=>q(r[k])).join(','))].join('\n');download(new Blob([text],{type:'text/csv;charset=utf-8'}),`SomaTO_${ctrl.currentAnalysis?.kind||'analysis'}.csv`);};
 box.querySelector('[data-csv]').onclick=safe(csv);box.querySelector('[data-png]').onclick=safe(()=>{const b=root.querySelector('.soma-analysis .graph-actions [data-png]');if(!b)throw Error('No active graph');b.click();});box.querySelector('[data-svg]').onclick=safe(()=>{const b=root.querySelector('.soma-analysis .graph-actions [data-svg]');if(!b)throw Error('No active graph');b.click();});
}

function installSomaPlayback138(ctrl){
 const root=ctrl.root,s=ctrl.s,cache=new Map();let bytes=0;const memGB=Math.max(2,Number(navigator.deviceMemory)||8),LIMIT=Math.min(256,Math.max(64,memGB*32))*1024*1024,MAX=64;
 const displayState=()=>({pbc:s.pbcMode||'raw',center_mode:s.centerMode||'box',center_selection:s.centerSelection||'protein'});
 const selection=()=>{const live=(s.displayLayers127||[]).filter(l=>l.enabled!==false),custom=live.some(l=>!l.component137&& !['protein','backbone','sidechain','lipid','water','ions','nucleic','all'].includes(String(l.selection||'').toLowerCase()));if(custom||live.some(l=>String(l.selection).toLowerCase()==='all'))return 'all';const p=[];const vals=new Set(live.map(l=>String(l.selection||'').toLowerCase()));if(vals.has('protein')||vals.has('backbone')||vals.has('sidechain')||s.align||!ctrl.sequenceData?.size)p.push('protein');if(vals.has('lipid'))p.push('lipid');if(vals.has('water'))p.push('(water and (name O or name OW or name OH2))');if(vals.has('ions'))p.push('ions');if(vals.has('nucleic'))p.push('nucleic');return p.length?p.join(' or '):'protein';};
 const key=(sys,time,sel,d)=>[sys.id,time,sel,d.pbc,d.center_mode,d.center_selection].join('|');
 const put=(k,b)=>{if(cache.has(k)){bytes-=cache.get(k).byteLength;cache.delete(k)}cache.set(k,b);bytes+=b.byteLength;while((bytes>LIMIT||cache.size>MAX)&&cache.size>1){const x=cache.keys().next().value;bytes-=cache.get(x).byteLength;cache.delete(x)}};
 const get=async(sys,time,sel,d)=>{if(ctrl.frameSource)return ctrl.frameSource.get(sys,time,sel,d,'vmd');const k=key(sys,time,sel,d);if(cache.has(k)){const b=cache.get(k);cache.delete(k);cache.set(k,b);return b;}const res=await api('/api/somato/frame/'+sys.id,{time,selection:sel,language:'vmd',...d},{raw:true,signal:ctrl.signal});if(res.status===204)return null;const b=await res.arrayBuffer();put(k,b);return b;};
 ctrl.frameCache138=cache;
 ctrl.updateFrame=async(time,generation)=>{if(ctrl.closed)return;if(!ctrl.playing)ctrl.readControls();$('emptyView').hidden=ctrl.systems.length>0&&!s.hidden;if(s.hidden||!ctrl.systems.length){ctrl.viewer.clearModels();ctrl.viewer.request();return}const d=displayState(),sel=selection();const frames=(await Promise.all(ctrl.systems.map(async sys=>{const b=await get(sys,time,sel,d);return b?{sys,buffer:b,packet:decode(b)}:null}))).filter(Boolean);if(generation!==ctrl.generation||ctrl.closed)return;
  const cen10=f=>ctrl.centerFor10?.(f.packet,f.sys)||f.packet.meta.display_center;(ctrl.lastPackets10??={});for(const f of frames)ctrl.lastPackets10[f.sys.id]=f.packet;const refs=new Map(),transforms=new Map();if(s.align10?.refId){const rf10=frames.find(x=>x.sys.id===s.align10.refId);if(rf10)refs.set(s.mode==='groups'?ctrl.cell(rf10.sys):0,rf10);}for(const f of frames){const cell=s.mode==='groups'?ctrl.cell(f.sys):0;if(!refs.has(cell))refs.set(cell,f);const seqSelected=new Set(Array.isArray(s.sequenceSelected139)?s.sequenceSelected139:ctrl.systems.map(x=>x.id)),selectedRow=seqSelected.has(f.sys.id),doAlign=s.align&&(s.alignUnselected137||selectedRow);if(!doAlign&&ctrl.lastFit143)delete ctrl.lastFit143[f.sys.id];if(doAlign&&refs.get(cell)===f){(ctrl.lastFit143??={})[f.sys.id]={mode:'reference',matched:0,rmsdBefore:0,rmsdAfter:0,rotation:[[1,0,0],[0,1,0],[0,0,1]],translation:[0,0,0]};}else if(doAlign){try{const ref=refs.get(cell),pr=ctrl.alignPairs143?.(ref.sys.id,f.sys.id),t=pr?fitPairs(f.packet,ref.packet,pr):fitPackets(f.packet,ref.packet,s.fit);(ctrl.lastFit143??={})[f.sys.id]={matched:t.matched,rmsdBefore:t.rmsdBefore,rmsdAfter:t.rmsdAfter,rotation:t.rotation,translation:t.translation,mode:pr?'pairs':'range'};const c=cen10(f);t.center=s.mode==='overlay'||s.mode==='groups'?cen10(ref):c?.map((v,j)=>c.reduce((z,x,i)=>z+x*t.rotation[i][j],0)+t.translation[j]);transforms.set(f.sys.id,t);}catch(e){(ctrl.lastFit143??={})[f.sys.id]={error:e.message,mode:'failed'};const n=root.querySelector('#alignmentNote110');if(n)n.textContent='Alignment unavailable for '+f.sys.name+': '+e.message;}}}
  if(!ctrl.sequenceData)ctrl.sequenceData=new Map();for(const f of frames)if((f.packet.meta.residue_table||[]).some(r=>r.protein))ctrl.sequenceData.set(f.sys.id,{meta:f.packet.meta});
  const meshes=(await Promise.all(frames.map(async f=>{const t=transforms.get(f.sys.id),center=t?.center||((s.mode==='overlay'||s.mode==='groups')&&refs.get(s.mode==='groups'?ctrl.cell(f.sys):0)?cen10(refs.get(s.mode==='groups'?ctrl.cell(f.sys):0)):cen10(f)),idx=ctrl.systems.indexOf(f.sys);const mesh=await ctrl.worker.build(f.buffer,{traceOnly:ctrl.viewer.backend==='canvas-trace',...colorSpecFor(ctrl,f.sys),index:idx,representation:'cartoon',sidechains:s.sidechains==='all'?'all':'none',show:'all',hide:'',highlight:s.highlights?.[f.sys.id]||'',focus127:true,fadeOthers:!!s.highlights?.[f.sys.id],focusIsActive:!!s.highlights?.[f.sys.id],fadeOpacity:s.focusAlpha??.15,fastPlayback:!!ctrl.playing,...(t?{rotation:t.rotation,translation:t.translation}:{}),...(center?{center}:{})},false);if(!s.centers[f.sys.id])s.centers[f.sys.id]=mesh.center;mesh.fitRadiusProtein=ctrl.proteinRadius10?.(f.packet,center||f.packet.meta.display_center);mesh.cell=ctrl.cell(f.sys);mesh.meta.baseId=f.sys.id;mesh.meta.name=`${f.sys.name} / ${f.packet.meta.time.toFixed(2)} ps`;mesh.systemIndex136=idx;return mesh;}))).filter(Boolean);
  for(const f of frames){const t=transforms.get(f.sys.id),center=t?.center||((s.mode==='overlay'||s.mode==='groups')&&refs.get(s.mode==='groups'?ctrl.cell(f.sys):0)?cen10(refs.get(s.mode==='groups'?ctrl.cell(f.sys):0)):cen10(f)),idx=ctrl.systems.indexOf(f.sys);for(const l of (s.layers?.[f.sys.id]||[]).slice(1)){if(l.enabled===false)continue;/* R10.2 D17: extra display layers (Add display layer) were never built in the final renderer */const m=await ctrl.worker.build(f.buffer,{traceOnly:ctrl.viewer.backend==='canvas-trace',...colorSpecFor(ctrl,f.sys),...(l.color?{color:l.color}:{}),index:idx,representation:l.representation||'sticks',sidechains:'none',show:/^[A-Za-z0-9_]*:[0-9]/.test(l.selection||'')?l.selection:'all',hide:'',highlight:'',fastPlayback:!!ctrl.playing,...(t?{rotation:t.rotation,translation:t.translation}:{}),...(center?{center}:{})},false);if(!m)continue;m.center=meshes.find(x=>x.meta.baseId===f.sys.id)?.center||m.center;m.cell=ctrl.cell(f.sys);m.meta.baseId=f.sys.id;m.meta.name=`${f.sys.name} / layer`;m.systemIndex136=idx;meshes.push(m);}}
  if(generation!==ctrl.generation||ctrl.closed)return;
  ctrl.viewer.setModels(meshes,s.mode==='overlay'?'overlay':'split');ctrl.paintAlign10?.();ctrl.fillCenterSegments10?.();ctrl.paintCenter10?.();ctrl.viewer.setSelection(s.focus?[s.focus]:[]);const tv=root.querySelector('#timeValue'),ts=root.querySelector('#timeSlider');if(tv)tv.value=time;if(ts)ts.value=time;$('resourceStatus').textContent=`${frames.length} systems / ${(ctrl.viewer.bytes()/1048576).toFixed(1)} MiB mesh / ${(bytes/1048576).toFixed(1)} MiB frame cache${ctrl.playing?' / fast playback':''}`;if(!s.focus&&ctrl.systems.length)s.focus=ctrl.systems[0].id;
  // Rebuilding all sequence DOM every trajectory frame was a major UI stall. Update it only when paused or when the focused sequence has never been painted.
  const sig=(ctrl.sequenceData?.get(s.focus)?.meta?.residue_table||[]).map(r=>r.protein?r.name+r.auth:'').join('|');if(!ctrl.playing||ctrl._sequenceSig138!==sig){ctrl._sequenceSig138=sig;ctrl.sequenceFor(s.focus);}
  if(ctrl.playing&&ctrl.frameSource)ctrl.frameSource.ahead(time,sel,d,'vmd');else if(ctrl.playing&&ctrl.timeline?.available){const times=[];let t=time;for(let j=0;j<2;j++){t+=ctrl.timeline.step;if(t>ctrl.timeline.end+1e-9)t=ctrl.timeline.start;times.push(t);}queueMicrotask(()=>times.forEach(t2=>ctrl.systems.forEach(sys=>get(sys,t2,sel,d).catch(()=>{}))));}
 };
 ctrl.play=async()=>{if(!ctrl.timeline?.available)return;ctrl.playing=true;const b=root.querySelector('#playPause');if(b)b.textContent='Pause';const target=1000/Math.max(1,Math.min(60,s.fps||24));let deadline=performance.now()+target;const advance=count=>{let t=s.time+ctrl.timeline.step*count;const span=ctrl.timeline.end-ctrl.timeline.start+ctrl.timeline.step;if(span>0)while(t>ctrl.timeline.end+1e-9)t-=span;return Math.max(ctrl.timeline.start,t);};while(ctrl.playing&&!ctrl.closed){const now=performance.now(),lag=Math.max(0,now-deadline),skip=Math.min(8,1+Math.floor(lag/target));s.time=advance(skip);await ctrl.requestFrame();deadline+=skip*target;const wait=deadline-performance.now();await new Promise(r=>setTimeout(r,Math.max(0,Math.min(target,wait))));}if(!ctrl.closed){if(b)b.textContent='Play';await ctrl.requestFrame();ctrl.changed();}};
 ctrl.onDispose(()=>{cache.clear();bytes=0});
}


/* 1.0.38 hotfix-139: decouple Sequence-number selection from Data picks,
   repair structure analysis dispatch, make SomaTO sequence rows vertical and
   independently selectable, and replace Hide panel with tab-off collapsing. */
function installShowGNHotfix139(ctrl){
 // HOTFIX4 restores one canonical design-ID selection shared by MainView,
 // Sequence view, CLANS and analysis plots. The previous 139-only sequence
 // selection state caused Picked IDs to diverge from MainView selection.
 repairShowGNStructureAnalysis139(ctrl);
}

function repairShowGNSequenceSelection139(ctrl){
 const root=ctrl.root,s=ctrl.s;
 const ids=()=>ctrl.rows.map(r=>r.id);
 const normalize=()=>{
  const all=ids(),known=new Set(all);
  if(!Array.isArray(s.sequenceSelected139))s.sequenceSelected139=[...all];
  else s.sequenceSelected139=s.sequenceSelected139.filter(id=>known.has(id));
  if(s.sequenceSelectAll139===true)for(const id of all)if(!s.sequenceSelected139.includes(id))s.sequenceSelected139.push(id);
  return new Set(s.sequenceSelected139);
 };
 const save=(set,allState=null)=>{
  s.sequenceSelected139=[...set].filter(id=>ctrl.byId.has(id));
  if(allState!==null)s.sequenceSelectAll139=!!allState;else if(ids().length)s.sequenceSelectAll139=s.sequenceSelected139.length===ids().length;
  s.sequenceTargetMode121='custom';s.sequenceTargets121=[...s.sequenceSelected139];s.sequencePage121=0;
  const mode=root.querySelector('#sequenceTargetsMode121');if(mode)mode.value='custom';
 };
 const paint=()=>{
  const set=normalize(),allIds=ids(),on=!!allIds.length&&allIds.every(id=>set.has(id));
  const all=root.querySelector('#sequenceAll138');if(all){all.classList.toggle('active',on);all.setAttribute('aria-pressed',String(on));all.textContent='All '+(on?'ON':'OFF');all.title='Toggle sequence-number Select only. Data picks are unchanged.';}
  for(const node of root.querySelectorAll('#sequenceRows121 .sequence-id-row121')){const id=node.dataset.modelId;if(!id||id==='consensus126')continue;node.classList.toggle('sequence-selected139',set.has(id));}
  ctrl.sequenceGrid113?.invalidate?.();ctrl.sequenceGrid113?.draw?.();
 };
 const refresh=async()=>{save(normalize());paint();await ctrl.renderRibbons126?.();};
 const all=root.querySelector('#sequenceAll138');if(all)all.onclick=safe(async()=>{const set=normalize(),allIds=ids(),on=!!allIds.length&&allIds.every(id=>set.has(id));const next=on?new Set():new Set(allIds);save(next,!on);paint();await ctrl.renderRibbons126?.();ctrl.changed();});
 const align=root.querySelector('#sequenceAlignOther138');if(align){const p=()=>{align.classList.toggle('active',!!s.alignUnselected136);align.setAttribute('aria-pressed',String(!!s.alignUnselected136));align.textContent='Align non-selected '+(s.alignUnselected136?'ON':'OFF');align.title='OFF: align only sequence-number Select rows. ON: also align sequence rows that are not selected.';};align.onclick=safe(async()=>{s.alignUnselected136=!s.alignUnselected136;ctrl.fitCache114?.clear();p();await ctrl.rebuild(false);ctrl.changed();});p();}
 const align2=root.querySelector('#alignOtherInFit138');if(align2){const p=()=>{align2.classList.toggle('active',!!s.alignUnselected136);align2.setAttribute('aria-pressed',String(!!s.alignUnselected136));align2.textContent='Non-selected '+(s.alignUnselected136?'ON':'OFF');};align2.onclick=safe(async()=>{s.alignUnselected136=!s.alignUnselected136;ctrl.fitCache114?.clear();p();const q=root.querySelector('#sequenceAlignOther138');if(q){q.classList.toggle('active',!!s.alignUnselected136);q.setAttribute('aria-pressed',String(!!s.alignUnselected136));q.textContent='Align non-selected '+(s.alignUnselected136?'ON':'OFF');}await ctrl.rebuild(false);ctrl.changed();});p();}
 if(ctrl.sequenceGrid113){
  ctrl.sequenceGrid113.getSelected=()=>normalize();
  ctrl.sequenceGrid113.onModel=safe(async(id,action)=>{if(action==='toggle'){const set=normalize();set.has(id)?set.delete(id):set.add(id);save(set);paint();await ctrl.renderRibbons126?.();ctrl.changed();return;}s.focus=id;ctrl.renderList();await ctrl.sequence();ctrl.changed();});
 }
 // Sequence targets are a view-level set. Do not rewrite Data/structure picks.
 save(normalize());paint();
 const oldCatalog=ctrl.catalog.bind(ctrl);ctrl.catalog=async()=>{await oldCatalog();const allIds=ids();if(!s.sequenceSelectionTouched139&&s.sequenceSelectAll139!==false){s.sequenceSelected139=[...allIds];s.sequenceSelectAll139=true;}else normalize();save(normalize());paint();};
 const oldRender=ctrl.renderRibbons126?.bind(ctrl);if(oldRender)ctrl.renderRibbons126=async(...a)=>{save(normalize());const out=await oldRender(...a);paint();return out;};
 const oldList139=ctrl.renderList.bind(ctrl);ctrl.renderList=(...a)=>{const out=oldList139(...a);paint();return out;};
}

function repairShowGNStructureAnalysis139(ctrl){
 const root=ctrl.root,kind=root.querySelector('#computeKind'),btn=root.querySelector('#computeChosen');if(!kind||!btn)return;
 const structureIds=()=>ctrl.targetIds().filter(id=>ctrl.byId.get(id)?.atoms>0);
 const referenceFor=async ids=>{
  let ref=ctrl.s.reference;if(!ref||!ctrl.byId.get(ref)?.atoms)ref=ids[0]||ctrl.rows.find(r=>r.atoms>0)?.id;
  if(!ref)throw Error('Load at least one structure with coordinates.');
  if(ctrl.s.reference!==ref){ctrl.s.reference=ref;await ctrl.setReference?.(ref);}return ref;
 };
 const run=async k=>{
  ctrl.readControls();const ids=structureIds();if(!ids.length)throw Error('No structural entries in the current Structure analysis target. Choose All/Filtered/Picked structures that have coordinates.');
  ctrl.s.lastKind=k;
  if(k==='rmsd'||k==='pca'){
   const reference=await referenceFor(ids);if(k==='pca'&&ids.length<3)throw Error('PCA needs at least 3 structures in the Structure analysis target.');
   let components=Math.max(2,Math.min(+root.querySelector('#components')?.value||2,Math.max(2,ids.length-1))),clusters=Math.max(2,+root.querySelector('#clusters')?.value||2);if(k==='pca')clusters=Math.min(clusters,ids.length-1);
   const body={ids,reference,fit:ctrl.s.fit||'all',feature:ctrl.s.feature||'all',mode:ctrl.s.mapping||'sequence',n_components:components,k:clusters,selection_text:root.querySelector('#analysisSelection110')?.value||'protein and name CA',fit_selection:root.querySelector('#fitAtomSelection110')?.value||'protein and name CA',language:root.querySelector('#analysisLanguage110')?.value||'vmd'};
   await ctrl.job(await api('/api/compute/'+k,body),r=>ctrl.newResult(r,k));return;
  }
  const body={kind:k,ids,language:root.querySelector('#analysisLanguage110')?.value||'vmd',selection_text:root.querySelector('#analysisSelection110')?.value||(k==='pore'?'protein':'protein and name CA')};
  if(k==='distance')Object.assign(body,{group_a:root.querySelector('#distanceA110')?.value||'protein',group_b:root.querySelector('#distanceB110')?.value||'protein',axis:root.querySelector('#distanceAxis110')?.value||'r',center_method:root.querySelector('#distanceCenter110')?.value||'com'});
  if(k==='pore'){body.axis=root.querySelector('[data-hole-axis]')?.value||'z';body.step=+(root.querySelector('[data-hole-step]')?.value||0.5);const cp=root.querySelector('[data-cpoint]')?.value?.trim()||'';if(cp){const a=cp.split(/[\s,]+/).map(Number);if(a.length!==3||!a.every(Number.isFinite))throw Error('Pore initial point must be x,y,z');body.cpoint=a;}}
  await ctrl.job(await api('/api/showgun/analyze',body),r=>ctrl.newResult(r,k));
 };
 btn.onclick=safe(()=>run(kind.value));
 const rmsd=root.querySelector('#computeRMSD');if(rmsd)rmsd.onclick=safe(()=>run('rmsd'));
 const pca=root.querySelector('#computePCA');if(pca)pca.onclick=safe(()=>run('pca'));
 ctrl.runStructureAnalysis139=run;
}

function installSomaHotfix139(ctrl){
 repairSomaSequenceSelection139(ctrl);
 repairSomaInspectorTabs139(ctrl);
}

function repairSomaSequenceSelection139(ctrl){
 const root=ctrl.root,s=ctrl.s,strips=root.querySelector('#systemSequences'),header=root.querySelector('#somaSequenceHeader138');if(!strips||!header)return;
 // Sequence rows are always a vertical stack below the main 3-D viewport.
 strips.classList.add('soma-sequence-vertical139');
 const ids=()=>ctrl.systems.map(x=>x.id);
 const normalize=()=>{const all=ids(),known=new Set(all);if(!Array.isArray(s.sequenceSelected139))s.sequenceSelected139=[...all];else s.sequenceSelected139=s.sequenceSelected139.filter(id=>known.has(id));if(s.sequenceSelectAll139===true)for(const id of all)if(!s.sequenceSelected139.includes(id))s.sequenceSelected139.push(id);return new Set(s.sequenceSelected139);};
 const save=(set,allState=null)=>{s.sequenceSelected139=[...set].filter(id=>ctrl.systems.some(x=>x.id===id));if(allState!==null)s.sequenceSelectAll139=!!allState;else if(ids().length)s.sequenceSelectAll139=s.sequenceSelected139.length===ids().length;};
 const decorate=()=>{let set=normalize();if(set.size!==ids().length){save(new Set(ids()));set=normalize()}for(const row of strips.querySelectorAll('.system-sequence')){row.hidden=false;const id=row.dataset.systemId137;if(!id)continue;/* UI301-10 */row.querySelector('.sequence-select139')?.remove();row.classList.remove('sequence-unselected139');}};
 const all=header.querySelector('#somaSequenceAll138'),align=header.querySelector('#somaSequenceAlign138');
 const paint=()=>{const set=normalize(),allIds=ids(),on=!!allIds.length&&allIds.every(id=>set.has(id));if(all){all.classList.toggle('active',on);all.textContent='All '+(on?'ON':'OFF');all.setAttribute('aria-pressed',String(on));all.title='Toggle sequence-number Select only. System/Data registration is unchanged.';}if(align){align.classList.toggle('active',!!s.alignUnselected137);align.textContent='Align non-selected '+(s.alignUnselected137?'ON':'OFF');align.setAttribute('aria-pressed',String(!!s.alignUnselected137));align.title='OFF: align sequence-number Select rows only. ON: also align non-selected sequence rows.';}decorate();};
 if(all)all.onclick=safe(async()=>{const set=normalize(),allIds=ids(),on=!!allIds.length&&allIds.every(id=>set.has(id));save(on?new Set():new Set(allIds),!on);paint();if(s.align)await ctrl.requestFrame();ctrl.changed();});
 if(align)align.onclick=safe(async()=>{s.alignUnselected137=!s.alignUnselected137;s.align=true;const q=root.querySelector('#somaAlign');if(q)q.checked=true;paint();await ctrl.requestFrame();ctrl.changed();});
 const a2=root.querySelector('#somaAlignOther138');if(a2){const p=()=>{a2.classList.toggle('active',!!s.alignUnselected137);a2.textContent='Non-selected '+(s.alignUnselected137?'ON':'OFF');};a2.onclick=safe(async()=>{s.alignUnselected137=!s.alignUnselected137;s.align=true;p();paint();await ctrl.requestFrame();ctrl.changed();});p();}
 const oldSeq=ctrl.sequenceFor.bind(ctrl);ctrl.sequenceFor=id=>{oldSeq(id);for(const row of strips.querySelectorAll('.system-sequence'))row.hidden=false;paint();};
 // Force next frame to use the new independent sequence selection.
 s.hiddenSequenceRows=[];paint();
 const oldReload=ctrl.reload?.bind(ctrl);if(oldReload)ctrl.reload=async(...a)=>{const r=await oldReload(...a);if(s.sequenceSelectAll139!==false)s.sequenceSelected139=ids();else normalize();paint();return r;};
}

function repairSomaInspectorTabs139(ctrl){
 const root=ctrl.root,{left,data,display,analysis}=somaPanes138(ctrl);if(!left)return;root.querySelector('#toggleSomaLeft138')?.remove();ctrl.s.leftHidden138=false;left.hidden=false;root.querySelector('.workbench')?.classList.remove('soma-left-hidden138');
 const nav=left.querySelector('.soma-left-tabs136');if(!nav)return;const panes={data,display,analysis},work=root.querySelector('.workbench');
 const apply=name=>{for(const [k,p] of Object.entries(panes))if(p)p.hidden=k!==name;for(const b of nav.querySelectorAll('button'))b.classList.toggle('active',b.dataset.tab===name);const off=!name;work?.classList.toggle('soma-tabs-off139',off);left.classList.toggle('soma-tabs-off139',off);requestAnimationFrame(()=>{ctrl.viewer?.request();ctrl.analysisPlot?.draw?.();});};
 for(const b of nav.querySelectorAll('button'))b.onclick=()=>{const same=b.classList.contains('active');apply(same?null:b.dataset.tab);ctrl.changed();};
 const active=nav.querySelector('button.active')?.dataset.tab||'data';apply(active);
}


/* HOTFIX-140: selection emphasis/order + plot color consistency; SomaTO compact
   sequence controls, one horizontal scrollbar, shared residue selection. */
function installShowGNHotfix140(ctrl){
 const root=ctrl.root,s=ctrl.s;
 // HOTFIX4: one selection state only. Sequence Pick == structure/Data Pick ==
 // CLANS Pick. Remove the old bulk buttons but preserve the normal Targets menu.
 for(const id of ['sequenceSelection136','sequenceAll137','sequenceAlignOther137','sequenceAll138','sequenceAlignOther138','alignOtherInFit137','alignOtherInFit138'])root.querySelector('#'+id)?.remove();
 s.alignUnselected136=false;
 if(!s.hotfix141SelectionMigrated){
  // 1.0.38 HOTFIX2/3 forced a synthetic custom target list. If that legacy
  // state exists, return Sequence view to the real "Picked IDs" population.
  if(Array.isArray(s.sequenceSelected139)){
   s.sequenceTargetMode121='picked';s.sequenceTargets121=[];
   delete s.sequenceSelected139;delete s.sequenceSelectAll139;delete s.sequenceSelectionTouched139;
  }
  s.hotfix141SelectionMigrated=true;
 }
 const mode=root.querySelector('#sequenceTargetsMode121');if(mode){mode.value=s.sequenceTargetMode121||'picked';}
 const repaintRibbons=()=>ctrl.renderRibbons126?.().catch(e=>toast(e.message));
 const redrawLinked=()=>{ctrl.sequenceGrid113?.invalidate?.();ctrl.sequenceGrid113?.draw?.();ctrl.suite120?.redraw126?.();repaintRibbons();};
 // Restore the original SequenceGrid selection semantics: row Select modifies
 // ctrl.selected itself, so Picked IDs below the MainWindow always match.
 if(ctrl.sequenceGrid113){
  ctrl.sequenceGrid113.getSelected=()=>ctrl.selected;
  ctrl.sequenceGrid113.onModel=safe(async(id,action)=>{
   if(action==='toggle'){
    ctrl.selected.has(id)?ctrl.selected.delete(id):ctrl.selected.add(id);
    ctrl.viewer?.setSelection(ctrl.selected);ctrl.renderList();ctrl.refreshPlot();
    ctrl.sequenceGrid113.invalidate?.();ctrl.sequenceGrid113.draw?.();
    ctrl.suite120?.redraw126?.();await ctrl.renderRibbons126?.();ctrl.sync126?.();
   }else{
    s.focus=id;ctrl.renderList();await ctrl.sequence();
   }
   ctrl.changed();
  });
 }
 // Do not overwrite sequenceTargetMode121 or sequenceTargets121 here. The core
 // renderer already implements Picked IDs / Focused ID / Choose IDs correctly.
 // We only annotate rows that are actually rendered.
 const originalRibbons=ctrl.renderRibbons126?.bind(ctrl);
 if(originalRibbons&&!ctrl._hotfix141Ribbons){
  ctrl._hotfix141Ribbons=true;
  ctrl.renderRibbons126=async(...args)=>{
   const out=await originalRibbons(...args);
   for(const row of root.querySelectorAll('#sequenceRows121 .sequence-id-row121')){
    const id=row.dataset.modelId;if(!id||id==='consensus126')continue;
    row.classList.remove('sequence-selected139','sequence-muted140');
    row.classList.toggle('sequence-picked140',ctrl.selected.has(id));
   }
   return out;
  };
 }
 // Any selection change from Data, Structure plot or CLANS must immediately
 // update the Sequence grid and the Picked IDs ribbon population.
 const oldRenderList=ctrl.renderList?.bind(ctrl);
 if(oldRenderList&&!ctrl._hotfix141List){
  ctrl._hotfix141List=true;
  ctrl.renderList=(...a)=>{const out=oldRenderList(...a);queueMicrotask(redrawLinked);return out;};
 }
 queueMicrotask(redrawLinked);
}

function installSomaHotfix140(ctrl){
 const root=ctrl.root,s=ctrl.s,strips=root.querySelector('#systemSequences');
 // Remove bulk Sequence/Align buttons. Individual sequence rows remain selectable.
 for(const id of ['somaSequenceControls136','somaSequenceControls137','somaSequenceAlign138','somaAlignOther138'])root.querySelector('#'+id)?.remove();
 s.alignUnselected136=false;s.alignUnselected137=false;
 // The legacy shared load-progress panel (#loadProgress114) already occupies the
 // fixed lower-left location. Remove the second progress panel inside the tab.
 root.querySelector('#somaProgress138')?.remove();
 if(!strips)return;
 const header=root.querySelector('#somaSequenceHeader138');if(header){for(const b of [...header.querySelectorAll('button')])if(b.id!=='somaSequenceAll138')b.remove();}
 let scroller=root.querySelector('#somaSequenceScroll140');
 if(!scroller){scroller=el('div','soma-sequence-scroll140','<div class="soma-sequence-scroll-spacer140"></div>');scroller.id='somaSequenceScroll140';strips.after(scroller);}
 const spacer=scroller.firstElementChild;
  let syncing=false;
 const rowId=row=>row?.dataset.systemId137||'';
 const rows=()=>[...strips.querySelectorAll('.system-sequence')];
 const sequenceStrips=()=>rows().map(r=>r.querySelector('.sequence')).filter(Boolean);
 const alignStrip=()=>root.querySelector('.alignment-strip-panel110 .align-residues110');
 const syncScroll=x=>{if(syncing)return;syncing=true;ctrl.seqScroll=x;for(const seq of [...sequenceStrips(),alignStrip()].filter(Boolean))if(seq.scrollLeft!==x)seq.scrollLeft=x;requestAnimationFrame(()=>syncing=false);};
 const configureScroll=()=>{
  const seqs=sequenceStrips();for(const seq of seqs){seq.onscroll=null;seq.classList.add('soma-sequence-shared-scroll140');}
  alignStrip()?.classList.add('soma-sequence-shared-scroll140');
  const widths=[...seqs,alignStrip()].filter(Boolean).map(n=>n.scrollWidth||n.clientWidth||0);const width=Math.max(scroller.clientWidth||0,...widths,1);
  spacer.style.width=width+'px';const x=Math.min(ctrl.seqScroll||0,Math.max(0,width-scroller.clientWidth));if(scroller.scrollLeft!==x)scroller.scrollLeft=x;syncScroll(x);
 };
 scroller.addEventListener('scroll',()=>syncScroll(scroller.scrollLeft),{signal:ctrl.signal,passive:true});
  // Each row already stores authentic chain/residue/insertion-code keys through
  // installStrip. Do not copy selected column numbers into another System:
  // its sequence may have gaps, different numbering, or a different chain.
 const decorate=()=>{
  configureScroll();
  for(const row of rows()){
   const id=rowId(row);if(!id)continue;
   const clear=row.querySelector('[data-clear]');if(clear){clear.onclick=safe(async()=>{s.residueSelections??={};s.highlights??={};s.residueSelections[id]=[];s.highlights[id]='';ctrl.sequenceFor?.(id);await ctrl.requestFrame();ctrl.changed();});}
  }
 };
 const oldSequenceFor=ctrl.sequenceFor?.bind(ctrl);
 if(oldSequenceFor&&!ctrl._hotfix140SequenceFor){
  ctrl._hotfix140SequenceFor=true;
  ctrl.sequenceFor=id=>{const out=oldSequenceFor(id);requestAnimationFrame(decorate);return out;};
 }
 requestAnimationFrame(decorate);
}

/* 1.0.39: sequence visibility is independent from analysis selection. */
function installSomaSequenceVisibility139(ctrl){
 const root=ctrl.root,s=ctrl.s,strips=root.querySelector('#systemSequences'),header=root.querySelector('#somaSequenceHeader138');if(!strips||!header)return;
 let all=header.querySelector('#somaSequenceAll138');if(!all){all=el('button');all.id='somaSequenceAll138';header.querySelector('.grow')?.before(all);}
 const systemIds=()=>ctrl.systems.map(x=>x.id);
 const hidden=()=>{const known=new Set(systemIds());s.hiddenSequenceRows139=Array.isArray(s.hiddenSequenceRows139)?s.hiddenSequenceRows139.filter(id=>known.has(id)):[];return new Set(s.hiddenSequenceRows139);};
 const save=set=>{s.hiddenSequenceRows139=[...set].filter(id=>ctrl.systems.some(x=>x.id===id));};
 const apply=()=>{const off=hidden(),ids=systemIds();for(const row of strips.querySelectorAll('.system-sequence')){const id=row.dataset.systemId137;if(!id)continue;let b=row.querySelector('.sequence-display-toggle139');if(!b){b=el('button','sequence-display-toggle139');const title=row.querySelector('.sequence-title');title?.insertBefore(b,title.querySelector('[data-clear]')||null);b.onclick=()=>{const next=hidden();next.has(id)?next.delete(id):next.add(id);save(next);apply();ctrl.changed();};}const on=!off.has(id);b.textContent='Display '+(on?'ON':'OFF');b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));row.classList.toggle('sequence-display-off139',!on);const sequence=row.querySelector('.sequence');if(sequence)sequence.hidden=!on;}const allOn=!!ids.length&&ids.every(id=>!off.has(id));all.textContent='Display all '+(allOn?'ON':'OFF');all.classList.toggle('active',allOn);all.setAttribute('aria-pressed',String(allOn));all.title='Show or collapse every system sequence row. Analysis selection is unchanged.';};
 all.onclick=()=>{const ids=systemIds(),off=hidden(),allOn=!!ids.length&&ids.every(id=>!off.has(id));save(allOn?new Set(ids):new Set());apply();ctrl.changed();};
 const oldSequenceFor=ctrl.sequenceFor?.bind(ctrl);if(oldSequenceFor&&!ctrl._sequenceVisibility139){ctrl._sequenceVisibility139=true;ctrl.sequenceFor=id=>{const out=oldSequenceFor(id);requestAnimationFrame(apply);return out;};}
 const oldReload=ctrl.reload?.bind(ctrl);if(oldReload&&!ctrl._sequenceVisibilityReload139){ctrl._sequenceVisibilityReload139=true;ctrl.reload=async(...args)=>{const out=await oldReload(...args);hidden();requestAnimationFrame(apply);return out;};}
 requestAnimationFrame(apply);
}
