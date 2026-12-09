/* IkkiTosen 1.0.37: launcher hit targets, ShowGN workflow repair, SomaTO unified frame/render pipeline. */
import {$,api,toast,runJob,makeJobUI} from './common.js';
import {decode,metricColor} from './geometry.js';
import {fitPackets} from './fit.js';
import {systemColor} from './somato/color.js';
const safe=f=>(...a)=>Promise.resolve().then(()=>f(...a)).catch(e=>{if(e?.name!=='AbortError')toast(e?.message||String(e))});
const rgbForIndex=i=>metricColor(Math.max(0,i),'cluster',0,7).map(v=>Math.round(Math.max(0,Math.min(1,v))*255));
const hexForIndex=i=>'#'+rgbForIndex(i).map(x=>x.toString(16).padStart(2,'0')).join('');
const el=(tag,cls='',html='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(html)n.innerHTML=html;return n};

export function enhanceShowGN137(ctrl){
 const root=ctrl.root,s=ctrl.s||(ctrl.s={});root.classList.add('release137','showgn137');
 // 1.0.36 put the controls into a generic sequence-analysis block. 1.0.37 moves
 // them beside the actual Sequence view / Align controls, where the state is visible.
 root.querySelector('#sequenceSelection136')?.remove();
 installShowGNSequenceButtons137(ctrl);
 repairShowGNAnalysisDomains137(ctrl);
 // External HOLE/CHAP are not part of the standard pore workflow. Fast Pore is
 // self-contained; legacy fields are removed only after features110 was made null-safe.
 root.querySelectorAll('option[value="hole"],option[value="chap"]').forEach(n=>n.remove());
 root.querySelectorAll('[data-hole-exe],[data-hole-radii]').forEach(n=>n.closest('label')?.remove?.()||n.remove());
 root.querySelectorAll('.pore-options110 small').forEach(n=>n.textContent='Fast Pore uses the built-in adaptive probe/centre-line search. No HOLE or CHAP executable is required.');
}

function installShowGNSequenceButtons137(ctrl){
 const root=ctrl.root,s=ctrl.s;
 const title=root.querySelector('.selected-sequences121 .sequence-title');
 if(title&&!root.querySelector('#sequenceAll137')){
  const all=document.createElement('button');all.id='sequenceAll137';all.type='button';
  const align=document.createElement('button');align.id='sequenceAlignOther137';align.type='button';
  const targetSelect=root.querySelector('#sequenceTargetsMode121');
  const paint=()=>{
   const ids=ctrl.rows.map(r=>r.id),allOn=s.sequenceTargetMode121==='custom'&&ids.length>0&&ids.every(id=>(s.sequenceTargets121||[]).includes(id));
   all.classList.toggle('active',allOn);all.setAttribute('aria-pressed',String(allOn));all.textContent='All '+(allOn?'ON':'OFF');
   align.classList.toggle('active',!!s.alignUnselected136);align.setAttribute('aria-pressed',String(!!s.alignUnselected136));align.textContent='Align non-selected '+(s.alignUnselected136?'ON':'OFF');
  };
  all.onclick=safe(async()=>{
   const ids=ctrl.rows.map(r=>r.id),allOn=s.sequenceTargetMode121==='custom'&&ids.length>0&&ids.every(id=>(s.sequenceTargets121||[]).includes(id));
   if(allOn){
    const prev=s.sequenceBeforeAll137||{};s.sequenceTargetMode121=prev.mode||'picked';s.sequenceTargets121=Array.isArray(prev.targets)?prev.targets:[];
   }else{
    s.sequenceBeforeAll137={mode:s.sequenceTargetMode121,targets:[...(s.sequenceTargets121||[])]};s.sequenceTargetMode121='custom';s.sequenceTargets121=ids;
   }
   if(targetSelect)targetSelect.value=s.sequenceTargetMode121;s.sequencePage121=0;paint();await ctrl.renderRibbons126?.();ctrl.changed();
  });
  align.onclick=safe(async()=>{s.alignUnselected136=!s.alignUnselected136;ctrl.fitCache114?.clear();paint();await ctrl.rebuild(false);ctrl.changed();});
  const grow=title.querySelector('.grow');if(grow)title.insertBefore(all,grow);else title.append(all);title.insertBefore(align,grow||null);paint();
  targetSelect?.addEventListener('change',()=>queueMicrotask(paint),{signal:ctrl.signal});
 }
 const alignTitle=root.querySelector('.alignment-strip-panel110 .sequence-title');
 if(alignTitle&&!root.querySelector('#alignOtherInFit137')){
  const b=document.createElement('button');b.id='alignOtherInFit137';b.type='button';
  const paint=()=>{b.classList.toggle('active',!!s.alignUnselected136);b.textContent='Non-selected '+(s.alignUnselected136?'ON':'OFF');b.setAttribute('aria-pressed',String(!!s.alignUnselected136));};
  b.onclick=safe(async()=>{s.alignUnselected136=!s.alignUnselected136;ctrl.fitCache114?.clear();paint();root.querySelector('#sequenceAlignOther137')?.classList.toggle('active',!!s.alignUnselected136);const q=root.querySelector('#sequenceAlignOther137');if(q)q.textContent='Align non-selected '+(s.alignUnselected136?'ON':'OFF');await ctrl.rebuild(false);ctrl.changed();});
  alignTitle.append(b);paint();
 }
}

function repairShowGNAnalysisDomains137(ctrl){
 const root=ctrl.root,seq=root.querySelector('.sequence-tools121'),str=root.querySelector('.structure-tools121');if(!seq||!str)return;
 const repair=()=>{
  // Sequence workflow must never sit inside the Structure Compute workflow.
  const seqCompute=root.querySelector('#computeSequence126')?.closest('.flow-block132,.sequence-compute126,.section');
  if(seqCompute&&seqCompute.parentElement!==seq){const exp=seq.querySelector('.sequence-export126,.flow-block132[data-flow132="export"]');seq.insertBefore(seqCompute,exp||null);}
  const seqAdd=root.querySelector('#addSequence126')?.closest('.flow-block132,.sequence-compute126,.section');
  if(seqAdd&&seqAdd.parentElement!==seq)seq.prepend(seqAdd);
  const seqExport=root.querySelector('.sequence-export126');if(seqExport&&seqExport.parentElement!==seq)seq.append(seqExport);
  // Structure Compute is anchored by computeChosen and remains structure-only.
  const strCompute=root.querySelector('#computeChosen')?.closest('.flow-block132,.section');
  if(strCompute&&strCompute.parentElement!==str){const exp=str.querySelector('.compute-export126');str.insertBefore(strCompute,exp||null);}
  for(const node of str.querySelectorAll('.sequence-compute126,.sequence-export126'))seq.append(node);
  for(const id of ['computeSequence126','sequenceComputeKind126','seqData126','seqFigure126','seqPNG126']){
   const n=root.querySelector('#'+id);if(n&&str.contains(n)){const block=n.closest('.flow-block132,.section')||n;seq.append(block);}
  }
  seq.dataset.analysisDomain137='sequence';str.dataset.analysisDomain137='structure';
 };
 repair();queueMicrotask(repair);requestAnimationFrame(repair);
}

export function enhanceSomaTO137(ctrl){
 const root=ctrl.root,s=ctrl.s;root.classList.add('release137','somato137');
 s.alignUnselected137??=!!s.alignUnselected136;
 s.hiddenSequenceRows=Array.isArray(s.hiddenSequenceRows)?s.hiddenSequenceRows:[];
 installSomaLayout137(ctrl);
 installSomaDisplay137(ctrl);
 installSomaSequence137(ctrl);
 installSomaFrames137(ctrl);
 installSomaAnalysis137(ctrl);
 root.querySelectorAll('option[value="hole"],option[value="chap"]').forEach(n=>n.remove());
 root.querySelectorAll('[data-hole-exe],[data-hole-radii]').forEach(n=>n.closest('label')?.remove?.()||n.remove());
 root.querySelectorAll('.external-tool-status').forEach(n=>n.textContent='Built in: RMSD, RMSF, geometric H-bond contacts, distance and Fast Pore. Fast Pore uses the internal adaptive probe/centre-line method; no external pore executable is required.');
}

function somaPanes137(ctrl){
 const left=ctrl.root.querySelector('.sidebar'),panes=left?[...left.querySelectorAll(':scope > .soma-tab-pane136')]:[];
 return {left,data:panes[0],display:panes[1],analysis:panes[2]};
}

function installSomaLayout137(ctrl){
 const root=ctrl.root,{left,data,display,analysis}=somaPanes137(ctrl);if(!left||!data||!display||!analysis)return;
 root.querySelector('.compute-sidebar')?.remove();
 // Recover the complete Analysis toolset, even if older classifiers placed it in Data/Display.
 const analysisSelectors=['#runSomaAnalysis','#somaAnalysisHistory','.extension-tools','#analysisContextTitle'];
 for(const selector of analysisSelectors){for(const n of root.querySelectorAll(selector)){const sec=n.closest('.section')||n;if(!analysis.contains(sec))analysis.append(sec);}}
 for(const sec of [...data.querySelectorAll(':scope > .section'),...display.querySelectorAll(':scope > .section')]){
  if(sec.querySelector('#runSomaAnalysis,#somaAnalysisHistory,#analysisContextTitle')||/trajectory analysis|analysis history|local python/i.test(sec.textContent||''))analysis.append(sec);
 }
 // Old right-tab state left hidden attributes on moved sections. Once the tools live in
 // the left Analysis pane, the pane itself is the only visibility switch.
 for(const sec of analysis.querySelectorAll(':scope > .section'))sec.hidden=false;
 // Compact Data: retain system cards, but expose only the two explicit load buttons + name + Load.
 if(!root.querySelector('#somaDataSimple137')){
  const box=el('section','section soma-data-simple137','<h3>Data</h3><div class="two"><button id="loadTopology137">Load Topology</button><button id="loadTrajectory137">Load Trajectory</button></div><div class="path-status137"><small id="topologyStatus137">Topology: not selected</small><small id="trajectoryStatus137">Trajectory: optional / not selected</small></div><label>System name<input id="systemNameMirror137" class="full" placeholder="System name"></label><button id="loadSystemMirror137" class="primary full">Load System</button><details><summary>Advanced server paths</summary><div id="advancedPaths137"></div></details>');box.id='somaDataSimple137';
  data.prepend(box);
  const topOld=root.querySelector('#chooseTopology'),trajOld=root.querySelector('#chooseTrajectory'),loadOld=root.querySelector('#loadSystem'),nameOld=root.querySelector('#systemName'),topPath=root.querySelector('#topologyPath'),trajPath=root.querySelector('#trajectoryPath');
  const watchPath=(button,old,path,status,prefix)=>{button.onclick=()=>{const before=path?.value||'';old?.click();let tries=0;const timer=setInterval(()=>{tries++;const v=path?.value||'';status.textContent=prefix+': '+(v?v.split(/[\\/]/).pop():(prefix==='Trajectory'?'optional / not selected':'not selected'));if(v!==before||tries>60)clearInterval(timer);},100);};};
  watchPath(box.querySelector('#loadTopology137'),topOld,topPath,box.querySelector('#topologyStatus137'),'Topology');watchPath(box.querySelector('#loadTrajectory137'),trajOld,trajPath,box.querySelector('#trajectoryStatus137'),'Trajectory');box.querySelector('#loadSystemMirror137').onclick=()=>loadOld?.click();
  const mirror=box.querySelector('#systemNameMirror137');mirror.value=nameOld?.value||'';mirror.oninput=()=>{if(nameOld)nameOld.value=mirror.value};nameOld?.addEventListener('change',()=>mirror.value=nameOld.value,{signal:ctrl.signal});
  const adv=box.querySelector('#advancedPaths137');for(const n of [topPath?.previousElementSibling,topPath,trajPath?.previousElementSibling,trajPath].filter(Boolean))adv.append(n);
  const update=()=>{const t=topPath?.value||'',q=trajPath?.value||'';box.querySelector('#topologyStatus137').textContent='Topology: '+(t?t.split(/[\\/]/).pop():'not selected');box.querySelector('#trajectoryStatus137').textContent='Trajectory: '+(q?q.split(/[\\/]/).pop():'optional / not selected');if(nameOld&&nameOld.value&&!mirror.matches(':focus'))mirror.value=nameOld.value;};
  ['topologyFile','trajectoryFile'].forEach(id=>root.querySelector('#'+id)?.addEventListener('change',()=>setTimeout(update,20),{signal:ctrl.signal}));
  box.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>setTimeout(update,120),{signal:ctrl.signal}));update();
 }
 // Hide legacy load card but keep its inputs/listeners alive. Keep system list/count visible.
 const legacyLoad=root.querySelector('#chooseTopology')?.closest('.section');if(legacyLoad){legacyLoad.classList.add('legacy-load137');legacyLoad.hidden=true;}
 root.querySelector('#chooseSystemFiles')?.remove();root.querySelector('#chooseSystemFolder')?.remove();
 const clearDrawing=root.querySelector('#clearSomaDrawing'),clearAll=root.querySelector('#clearSomaAll');if(clearDrawing)clearDrawing.closest('.section')?.classList.add('legacy-lower137');if(clearAll)clearAll.closest('.section')?.classList.add('legacy-lower137');
 // Ensure tabs are exactly Data / Display / Analysis with no extra right-side mode UI.
 left.querySelectorAll('.right-mode-tabs107').forEach(n=>n.remove());root.querySelectorAll('[data-right-panel107]').forEach(n=>n.removeAttribute('data-right-panel107'));
}

const CORE137={
 protein:{selection:'protein',representation:'cartoon',label:'Protein',colorMode:'identity',color:'#8aa8ff'},
 lipid:{selection:'lipid',representation:'sticks',label:'Lipid',color:'#d3a34a'},
 water:{selection:'water',representation:'spheres',label:'Water',color:'#76bfe7'},
 ions:{selection:'ions',representation:'spheres',label:'Ions',color:'#e77d83'}
};
function ensureCoreLayers137(ctrl){
 const s=ctrl.s;s.displayLayers127=Array.isArray(s.displayLayers127)?s.displayLayers127:[];s.baseVisible127=false;
 // Remove 1.0.36 preset-generated duplicates and create one persistent row per component.
 const custom=s.displayLayers127.filter(l=>!l.component137&&!['protein','lipid','water','ions'].includes(String(l.selection||'').trim().toLowerCase()));
 const existing=new Map(s.displayLayers127.filter(l=>l.component137).map(l=>[l.component137,l]));
 const core=Object.entries(CORE137).map(([k,v])=>({...v,...existing.get(k),selection:v.selection,representation:existing.get(k)?.representation||v.representation,component137:k,enabled:existing.has(k)?existing.get(k).enabled!==false:k==='protein',language:'vmd',opacity:existing.get(k)?.opacity??1}));
 s.displayLayers127=[...core,...custom].slice(0,12);return core;
}
function installSomaDisplay137(ctrl){
 const root=ctrl.root,{display}=somaPanes137(ctrl);if(!display)return;ensureCoreLayers137(ctrl);
 root.querySelector('#componentDisplay136')?.remove();root.querySelectorAll('.layers127').forEach(n=>n.classList.add('legacy-layers137'));
 if(root.querySelector('#somaDisplay137'))return;
 const panel=el('section','section soma-display137','<h3>Display</h3><div class="component-toggles137"></div><h4>Add render</h4><div class="two"><label>Select<select id="renderSelect137"><option value="protein">Protein</option><option value="lipid">Lipid</option><option value="water">Water</option><option value="ions">Ions</option><option value="custom">Custom selection</option></select></label><label>Render Type<select id="renderType137"><option value="cartoon">Cartoon</option><option value="sticks">Licorice</option><option value="spheres">Spheres</option><option value="surface">Surface</option></select></label></div><input id="renderCustom137" class="full" placeholder="VMD selection, e.g. resname ATP" hidden><button id="addRender137" class="full">Add Render</button><div id="renderLayers137" class="render-layers137"></div><details class="display-advanced137"><summary>Alignment / PBC / export</summary><div id="displayAdvanced137"></div></details>');panel.id='somaDisplay137';
  display.prepend(panel);
 const toggles=panel.querySelector('.component-toggles137');for(const [k,v] of Object.entries(CORE137)){const b=document.createElement('button');b.dataset.component=k;b.textContent=v.label;toggles.append(b);}
 const state=()=>new Map(ctrl.s.displayLayers127.filter(l=>l.component137).map(l=>[l.component137,l]));
 const paint=()=>{const m=state();for(const b of toggles.querySelectorAll('button[data-component]')){const on=m.get(b.dataset.component)?.enabled!==false;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));b.textContent=CORE137[b.dataset.component].label+' '+(on?'ON':'OFF');}renderRows();};
 for(const b of toggles.querySelectorAll('button[data-component]'))b.onclick=safe(async()=>{const l=state().get(b.dataset.component);if(l)l.enabled=l.enabled===false;paint();ctrl.updateLayers127?.();await ctrl.requestFrame();ctrl.changed();});
 const sel=panel.querySelector('#renderSelect137'),type=panel.querySelector('#renderType137'),custom=panel.querySelector('#renderCustom137');sel.onchange=()=>{custom.hidden=sel.value!=='custom';if(sel.value!=='custom')type.value=CORE137[sel.value]?.representation||'sticks';};
 panel.querySelector('#addRender137').onclick=safe(async()=>{if(ctrl.s.displayLayers127.length>=12)throw Error('At most 12 render layers. Remove an unused layer first.');const key=sel.value,selection=key==='custom'?custom.value.trim():key;if(!selection)throw Error('Enter a selection.');let representation=type.value;if(representation==='cartoon'&&key!=='protein')representation='sticks';ctrl.s.displayLayers127.push({selection,language:'vmd',representation,color:key==='custom'?'#b78be8':CORE137[key]?.color||'#b78be8',colorMode:key==='protein'?'identity':'solid',opacity:1,enabled:true,user137:true});renderRows();ctrl.updateLayers127?.();await ctrl.requestFrame();ctrl.changed();});
 function renderRows(){const h=panel.querySelector('#renderLayers137');h.replaceChildren();for(const [i,l] of ctrl.s.displayLayers127.entries()){if(l.component137)continue;const row=el('div','layer-row137');const c=document.createElement('input');c.type='checkbox';c.checked=l.enabled!==false;const t=el('span','grow',`${l.selection} / ${l.representation}`);const del=el('button','','×');c.onchange=safe(async()=>{l.enabled=c.checked;await ctrl.requestFrame();ctrl.changed()});del.onclick=safe(async()=>{ctrl.s.displayLayers127.splice(i,1);renderRows();await ctrl.requestFrame();ctrl.changed()});row.append(c,t,del);h.append(row);}}
 // Move useful existing controls into a compact advanced disclosure; hide duplicate legacy UI.
 const adv=panel.querySelector('#displayAdvanced137');for(const sec of [...display.querySelectorAll(':scope > .section')]){if(sec===panel||sec.classList.contains('legacy-layers137'))continue;if(sec.querySelector('#somaRepresentation,#somaAlign,#pbcMode110,#somaSnapshot,#renderMovie,#selectionHelp'))adv.append(sec);}
 display.querySelectorAll('.legacy-layers137').forEach(n=>n.hidden=true);
 const sc137=display.querySelector('.sidechain126');if(sc137){toggles.after(sc137);const bx=display.querySelector('.box126');if(bx)sc137.after(bx);} // same placement as ShowGN: sidechain toggle directly under the component toggles
 paint();
}

function installSomaSequence137(ctrl){
 const root=ctrl.root,s=ctrl.s,region=ctrl.sequenceRegion;if(!region)return;root.querySelector('#somaSequenceControls136')?.remove();root.querySelector('.seq-restore110')?.remove();
 if(!root.querySelector('#somaSequenceControls137')){
  const bar=el('div','sequence-selection136 soma-sequence-controls137','<b>Sequence view</b><button data-all>All ON</button><button data-align>Align non-selected OFF</button><small>All controls which System sequence rows are shown. Alignment can optionally include hidden rows.</small>');bar.id='somaSequenceControls137';region.prepend(bar);
  const all=bar.querySelector('[data-all]'),align=bar.querySelector('[data-align]');
  const paint=()=>{const allOn=ctrl.systems.length>0&&ctrl.systems.every(x=>!s.hiddenSequenceRows.includes(x.id));all.classList.toggle('active',allOn);all.textContent='All '+(allOn?'ON':'OFF');all.setAttribute('aria-pressed',String(allOn));align.classList.toggle('active',!!s.alignUnselected137);align.textContent='Align non-selected '+(s.alignUnselected137?'ON':'OFF');align.setAttribute('aria-pressed',String(!!s.alignUnselected137));};
  all.onclick=safe(async()=>{const allOn=ctrl.systems.length>0&&ctrl.systems.every(x=>!s.hiddenSequenceRows.includes(x.id));s.hiddenSequenceRows=allOn?ctrl.systems.map(x=>x.id):[];paint();ctrl.sequenceFor(s.focus||ctrl.systems[0]?.id);await ctrl.requestFrame();ctrl.changed();});
  align.onclick=safe(async()=>{s.alignUnselected137=!s.alignUnselected137;s.align=true;if($('somaAlign'))$('somaAlign').checked=true;paint();await ctrl.requestFrame();ctrl.changed();});paint();
  const oldReload=ctrl.reload.bind(ctrl);ctrl.reload=async(...a)=>{const r=await oldReload(...a);s.hiddenSequenceRows=s.hiddenSequenceRows.filter(id=>ctrl.systems.some(x=>x.id===id));paint();return r};
 }
 const oldSeq=ctrl.sequenceFor.bind(ctrl);ctrl.sequenceFor=id=>{oldSeq(id);for(const row of root.querySelectorAll('.system-sequence')){const rid=row.dataset.systemId137||ctrl.systems.find(x=>row.querySelector('.sequence-title b')?.textContent===x.name)?.id;row.hidden=!!rid&&s.hiddenSequenceRows.includes(rid);}return undefined;};
}

function installSomaFrames137(ctrl){
 const s=ctrl.s,cache=new Map();let cacheBytes=0;const LIMIT=160*1024*1024,MAX=28;
 const displayState=()=>({pbc:s.pbcMode||'raw',center_mode:s.centerMode||'box',center_selection:s.centerSelection||'protein'});
 const packetSelection=()=>{const live=s.displayLayers127.filter(l=>l.enabled!==false),custom=live.some(l=>!l.component137);if(custom)return 'all';const parts=['protein'];if(live.some(l=>l.component137==='lipid'))parts.push('lipid');if(live.some(l=>l.component137==='water'))parts.push('(water and (name O or name OW or name OH2))');if(live.some(l=>l.component137==='ions'))parts.push('ions');return [...new Set(parts)].join(' or ');};
 const key=(sys,time,sel,d,language='vmd')=>[sys.id,time,sel,language,d.pbc,d.center_mode,d.center_selection].join('|');
 const put=(k,b)=>{if(cache.has(k)){cacheBytes-=cache.get(k).byteLength;cache.delete(k)}cache.set(k,b);cacheBytes+=b.byteLength;while((cacheBytes>LIMIT||cache.size>MAX)&&cache.size>1){const x=cache.keys().next().value;cacheBytes-=cache.get(x).byteLength;cache.delete(x)}};
 const get=async(sys,time,selection,d,language='vmd')=>{const k=key(sys,time,selection,d,language);if(cache.has(k)){const b=cache.get(k);cache.delete(k);cache.set(k,b);return b;}const res=await api('/api/somato/frame/'+sys.id,{time,selection,language,...d},{raw:true,signal:ctrl.signal});if(res.status===204)return null;const b=await res.arrayBuffer();put(k,b);return b;};
 ctrl.frameCache137=cache;
 ctrl.updateFrame=async(time,generation)=>{
  if(ctrl.closed)return;ctrl.readControls();for(const b of ctrl.root.querySelectorAll('[data-mode]'))b.classList.toggle('active',b.dataset.mode===s.mode);$('emptyView').hidden=ctrl.systems.length>0&&!s.hidden;if(s.hidden||!ctrl.systems.length){ctrl.viewer.clearModels();ctrl.viewer.request();return}
  const d=displayState(),selection=packetSelection(),packetLanguage='vmd';
  const frames=(await Promise.all(ctrl.systems.map(async sys=>{let buffer;try{buffer=await get(sys,time,selection,d,packetLanguage)}catch(e){if(selection==='all'&&/Empty selection/i.test(String(e.message)))buffer=await get(sys,time,'protein',d,'vmd');else throw e}return buffer?{sys,buffer,packet:decode(buffer)}:null}))).filter(Boolean);
  if(generation!==ctrl.generation||ctrl.closed)return;
  for(const f of frames){const n=document.getElementById('frameInfo_'+f.sys.id);if(n)n.textContent=`Frame ${f.packet.meta.frame} / ${f.packet.meta.time.toFixed(3)} ps`;}
  const refs=new Map(),transforms=new Map();for(const f of frames){const cell=s.mode==='groups'?ctrl.cell(f.sys):0;if(!refs.has(cell))refs.set(cell,f);const sequenceSelected=!s.hiddenSequenceRows.includes(f.sys.id),doAlign=s.align&&(s.alignUnselected137||sequenceSelected);if(doAlign){try{const ref=refs.get(cell),t=fitPackets(f.packet,ref.packet,s.fit);const c=f.packet.meta.display_center;t.center=s.mode==='overlay'||s.mode==='groups'?ref.packet.meta.display_center:c?.map((v,j)=>c.reduce((z,x,i)=>z+x*t.rotation[i][j],0)+t.translation[j]);transforms.set(f.sys.id,t)}catch(e){const n=document.getElementById('alignmentNote110');if(n)n.textContent='Alignment unavailable for '+f.sys.name+': '+e.message;}}}
  ctrl.sequenceData=new Map(frames.map(f=>[f.sys.id,{meta:f.packet.meta}]));
  const meshes=(await Promise.all(frames.map(async f=>{const t=transforms.get(f.sys.id),center=t?.center||f.packet.meta.display_center,idx=ctrl.systems.indexOf(f.sys);const mesh=await ctrl.worker.build(f.buffer,{traceOnly:ctrl.viewer.backend==='canvas-trace',color:'identity',index:idx,representation:'cartoon',sidechains:'none',show:'all',hide:'',highlight:s.highlights?.[f.sys.id]||s.highlight||'',fade:s.fade||'',fadeOthers:false,fastPlayback:!!ctrl.playing,...(t?{rotation:t.rotation,translation:t.translation}:{}),...(center?{center}: {})},false);if(!s.centers[f.sys.id])s.centers[f.sys.id]=mesh.center;mesh.cell=ctrl.cell(f.sys);mesh.meta.baseId=f.sys.id;mesh.meta.name=`${f.sys.name} / ${f.packet.meta.time.toFixed(2)} ps`;mesh.systemIndex136=idx;return mesh;}))).filter(Boolean);
  if(generation!==ctrl.generation||ctrl.closed)return;ctrl.viewer.setModels(meshes,s.mode==='overlay'?'overlay':'split');ctrl.viewer.setSelection(s.focus?[s.focus]:[]);$('timeValue').value=time;$('timeSlider').value=time;$('resourceStatus').textContent=`${frames.length} systems / ${(ctrl.viewer.bytes()/1048576).toFixed(1)} MiB mesh / frame cache ${(cacheBytes/1048576).toFixed(1)} MiB / one compact packet per System${ctrl.playing?' / fast-play mesh':''}`;if(!s.focus&&ctrl.systems.length)s.focus=ctrl.systems[0].id;ctrl.sequenceFor(s.focus);
  // Prefetch exactly one packet/system for the next frame. No duplicate component requests.
  if(ctrl.playing&&ctrl.timeline?.available){let next=time+ctrl.timeline.step;if(next>ctrl.timeline.end+1e-9)next=ctrl.timeline.start;queueMicrotask(()=>ctrl.systems.forEach(sys=>get(sys,next,selection,d,packetLanguage).catch(()=>{})));}
 };
 ctrl.play=async()=>{if(!ctrl.timeline?.available)return;ctrl.playing=true;$('playPause').textContent='Pause';while(ctrl.playing&&!ctrl.closed){const t0=performance.now();let next=s.time+ctrl.timeline.step;if(next>ctrl.timeline.end+1e-9)next=ctrl.timeline.start;s.time=next;await ctrl.requestFrame();const target=1000/Math.max(1,Math.min(60,s.fps||24));const wait=target-(performance.now()-t0);if(wait>1)await new Promise(r=>setTimeout(r,wait));}if(!ctrl.closed){$('playPause').textContent='Play';await ctrl.requestFrame();ctrl.changed()}};
 ctrl.onDispose(()=>{cache.clear();cacheBytes=0});
}

function installSomaAnalysis137(ctrl){
 const root=ctrl.root,{analysis}=somaPanes137(ctrl);if(!analysis)return;const panel=root.querySelector('#runSomaAnalysis')?.closest('.section');if(panel&&!analysis.contains(panel))analysis.prepend(panel);
 const plugin=root.querySelector('.extension-tools');if(plugin&&!analysis.contains(plugin))analysis.append(plugin);
 const btn=root.querySelector('#runSomaAnalysis');if(btn){const fresh=btn.cloneNode(true);btn.replaceWith(fresh);fresh.textContent='Compute all Systems';fresh.onclick=safe(async()=>{if(!ctrl.systems.length)throw Error('Load at least one System');ctrl.pause();ctrl.running=true;try{const kind=$('somaAnalysisKind').value,all=[];let commonKind=kind;for(let i=0;i<ctrl.systems.length;i++){const sys=ctrl.systems[i],stride=Math.max(1,+$('analysisStride').value||1),start=$('analysisStart').value===''?null:+$('analysisStart').value,end=$('analysisEnd').value===''?null:+$('analysisEnd').value,selection=$('analysisSelection').value||'protein',fit=$('analysisFit').value||'all',feature=$('analysisFeature').value||'all';let reply;if(kind==='rmsd')reply=await api('/api/somato/rmsd',{sid:sys.id,fit,feature,stride,start,end,selection_text:selection,language:'vmd'});else{const body={sid:sys.id,kind,selection_text:selection,language:'vmd',stride,start,end};if(kind==='rmsf')body.fit_selection=root.querySelector('#somaFitAtoms110')?.value||selection;if(kind==='distance'){body.group_a=$('somaDistanceA110')?.value||'protein';body.group_b=$('somaDistanceB110')?.value||'protein';body.axis=$('somaDistanceAxis110')?.value||'r';body.minimum_image=!!$('distanceMIC110')?.checked;}if(kind==='pore'){body.axis=root.querySelector('[data-hole-axis]')?.value||'z';body.step=+(root.querySelector('[data-hole-step]')?.value||0.5);const cp=root.querySelector('[data-cpoint]')?.value.trim();if(cp){const p=cp.split(/[\s,]+/).map(Number);if(p.length===3&&p.every(Number.isFinite))body.cpoint=p;}}reply=await api('/api/somato/analyze',body);}const r=await runJob(reply,ctrl.signal,makeJobUI);for(const row of r.records||[])all.push({...row,id:`${sys.id}:${row.id??row.frame??all.length}`,system:sys.id,system_name:sys.name,system_index136:i});commonKind=r.kind||commonKind;}const result={id:'combined-'+Date.now(),kind:commonKind,mode:'somato.multi-system',records:all,systems:ctrl.systems.map((x,i)=>({id:x.id,name:x.name,color:rgbForIndex(i)}))};ctrl.showAnalysis(result,true);paintAnalysisLegend137(ctrl,result);}finally{ctrl.running=false;$('jobBox')?.classList.remove('active')}});}
 const oldShow=ctrl.showAnalysis?.bind(ctrl);if(oldShow)ctrl.showAnalysis=(result,...a)=>{if(result?.records)result.records=result.records.map((r,i)=>({...r,system_index136:Number.isInteger(r.system_index136)?r.system_index136:ctrl.systems.findIndex(s=>s.id===(r.system||r.sid))}));const out=oldShow(result,...a);paintAnalysisLegend137(ctrl,result);return out};
 const kind=$('somaAnalysisKind');if(kind){for(const o of kind.options)if(o.value==='pore')o.textContent='Fast Pore (internal)';}
}
function paintAnalysisLegend137(ctrl,result){
 const graph=ctrl.root.querySelector('.soma-analysis');if(!graph)return;let host=graph.querySelector('.soma-system-legend137');if(!host){host=el('div','soma-system-legend137');graph.querySelector('.tabs')?.after(host);}host.replaceChildren();for(const [i,sys] of ctrl.systems.entries()){const row=el('span','legend-system137');const sw=el('i');sw.style.background=systemColor(ctrl,sys);row.append(sw,document.createTextNode(sys.name));host.append(row);}
}
