/* IkkiTosen 1.0.36: UI/performance consolidation requested for ShowGN + SomaTO. */
import {$,api,toast,runJob,makeJobUI} from './common.js';
import {decode} from './geometry.js';
import {fitPackets} from './fit.js';
import {metricColor} from './geometry.js';
const safe=f=>(...a)=>Promise.resolve().then(()=>f(...a)).catch(e=>{if(e?.name!=='AbortError')toast(e?.message||String(e))});
const rgbForIndex=i=>metricColor(Math.max(0,i),'cluster',0,7).map(v=>Math.round(Math.max(0,Math.min(1,v))*255));

export function enhanceShowGN136(ctrl){
  const root=ctrl.root,s=ctrl.s||(ctrl.s={});root.classList.add('release136','showgn136');
  s.alignUnselected136??=false;
  const host=ctrl.sequenceRegion?.querySelector('.section')||ctrl.sequenceRegion||root.querySelector('.center');
  if(host&&!root.querySelector('#sequenceSelection136')){
    const bar=document.createElement('div');bar.id='sequenceSelection136';bar.className='sequence-selection136';
    bar.innerHTML='<b>Sequence rows</b><button data-all-on>All ON</button><button data-all-off>All OFF</button><button data-align-other>Align non-selected OFF</button><small>All ON/OFF acts on the current filtered sequence population.</small>';
    host.prepend(bar);
    bar.querySelector('[data-all-on]').onclick=safe(async()=>{ctrl.selected=new Set(ctrl.filtered.map(r=>r.id));await ctrl.refreshSelection();ctrl.sequenceGrid113?.draw();});
    bar.querySelector('[data-all-off]').onclick=safe(async()=>{ctrl.selected.clear();await ctrl.refreshSelection();ctrl.sequenceGrid113?.draw();});
    const ab=bar.querySelector('[data-align-other]');const paint=()=>{ab.classList.toggle('active',!!s.alignUnselected136);ab.textContent='Align non-selected '+(s.alignUnselected136?'ON':'OFF');ab.setAttribute('aria-pressed',String(!!s.alignUnselected136));};
    ab.onclick=safe(async()=>{s.alignUnselected136=!s.alignUnselected136;ctrl.fitCache114?.clear();paint();await ctrl.rebuild(false);ctrl.changed();});paint();
  }
  // Remove external HOLE/CHAP presentation. BLAST remains for CLANS.
  root.querySelectorAll('.scientific-tools126').forEach(box=>{
    const sum=box.querySelector('summary');if(sum)sum.textContent='Scientific tools / BLAST+';
    box.querySelectorAll('option[value="hole"],option[value="chap"]').forEach(n=>n.remove());
    box.querySelectorAll('small').forEach(n=>{if(/HOLE|CHAP/i.test(n.textContent))n.textContent='BLAST+ is optional for paper-compatible CLANS similarity. Pore analysis is internal and does not require external HOLE/CHAP.'});
  });
  root.querySelectorAll('option[value="hole"],option[value="chap"]').forEach(n=>n.remove());
  root.querySelectorAll('[data-hole-exe],[data-hole-radii]').forEach(n=>n.closest('label')?.remove?.()||n.remove());
}

function moveChildren(from,to,pred){for(const n of [...from.children])if(pred(n))to.append(n)}
function titleOf(n){return (n.querySelector('h3,h4,summary')?.textContent||'').trim().toLowerCase()}

export function enhanceSomaTO136(ctrl){
  const root=ctrl.root,s=ctrl.s;root.classList.add('release136','somato136');s.sequenceActive??=false;s.alignUnselected136??=false;
  installSomaTabs136(ctrl);installComponentDisplay136(ctrl);installFastFrames136(ctrl);installAllSystemAnalysis136(ctrl);installSomaSequenceControls136(ctrl);
  root.querySelectorAll('option[value="hole"],option[value="chap"]').forEach(n=>n.remove());
  root.querySelectorAll('.scientific-tools126').forEach(n=>n.remove());
}

function installSomaTabs136(ctrl){
  const root=ctrl.root,left=root.querySelector('.sidebar'),right=root.querySelector('.compute-sidebar');if(!left||!right||root.querySelector('#somaLeftTabs136'))return;
  const nav=document.createElement('div');nav.id='somaLeftTabs136';nav.className='soma-left-tabs136';nav.innerHTML='<button data-tab="data" class="active">Data</button><button data-tab="display">Display</button><button data-tab="analysis">Analysis</button>';
  const data=document.createElement('div'),display=document.createElement('div'),analysis=document.createElement('div');data.className='soma-tab-pane136';display.className='soma-tab-pane136';analysis.className='soma-tab-pane136';display.hidden=analysis.hidden=true;
  const existing=[...left.children];left.replaceChildren(nav,data,display,analysis);existing.forEach(n=>data.append(n));
  for(const sec of [...right.children]){
    const t=titleOf(sec);
    if(/analysis|mdanalysis|trajectory analysis|pore|scientific/.test(t))analysis.append(sec);
    else if(/display|selection|snapshot|movie|representation/.test(t)||sec.querySelector('#somaRepresentation,[data-add],#selectionHelp,#somaSnapshot'))display.append(sec);
    else data.append(sec);
  }
  right.remove();
  const activate=name=>{for(const p of [data,display,analysis])p.hidden=true;({data,display,analysis}[name]).hidden=false;nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));requestAnimationFrame(()=>{ctrl.viewer?.request();ctrl.analysisPlot?.draw?.();});};
  nav.querySelectorAll('button').forEach(b=>b.onclick=()=>activate(b.dataset.tab));activate('data');
  // Combined topology+trajectory button is removed; explicit inputs remain.
  root.querySelector('#chooseSystemFiles')?.remove();
  const top=root.querySelector('#chooseTopology'),traj=root.querySelector('#chooseTrajectory');if(top)top.textContent='Load Topology';if(traj)traj.textContent='Load Trajectory';
}

function installComponentDisplay136(ctrl){
  const root=ctrl.root,rep=root.querySelector('#somaRepresentation');if(!rep||root.querySelector('#componentDisplay136'))return;
  const sec=document.createElement('section');sec.id='componentDisplay136';sec.className='section component-display136';sec.innerHTML='<h4>Molecular components</h4><div class="component-grid136"><button data-preset="protein">Protein</button><button data-preset="lipid">Lipid</button><button data-preset="water">Water</button><button data-preset="ions">Ions</button><button data-preset="all">Protein + environment</button></div><small>Protein uses cartoon. Lipids use licorice; water and ions use spheres. Component presets are applied to every registered System.</small>';
  rep.closest('.section')?.prepend(sec);
  const spec={protein:[['protein','cartoon']],lipid:[['lipid','sticks']],water:[['water','spheres']],ions:[['ions','spheres']],all:[['protein','cartoon'],['lipid','sticks'],['water','spheres'],['ions','spheres']]};
  for(const b of sec.querySelectorAll('button'))b.onclick=safe(async()=>{for(const sys of ctrl.systems){ctrl.s.layers[sys.id]=(spec[b.dataset.preset]||spec.protein).map(([selection,representation])=>({selection,language:'vmd',representation,sidechains:'none',show:'all',hide:'',fade:'',highlight:'',enabled:true}));}ctrl.renderCards();await ctrl.requestFrame();ctrl.changed();});
}

function installFastFrames136(ctrl){
  const cache=new Map();let bytes=0;const LIMIT=96*1024*1024;
  const key=(sid,time,sel,lang,display)=>sid+'|'+time+'|'+sel+'|'+lang+'|'+display.pbc+'|'+display.center_mode+'|'+display.center_selection;
  const put=(k,b)=>{if(cache.has(k)){bytes-=cache.get(k).byteLength;cache.delete(k)}cache.set(k,b);bytes+=b.byteLength;while(bytes>LIMIT||cache.size>36){const x=cache.keys().next().value;bytes-=cache.get(x).byteLength;cache.delete(x)}};
  const getFrame=async(sid,time,selection,language,display)=>{const k=key(sid,time,selection,language,display);if(cache.has(k)){const b=cache.get(k);cache.delete(k);cache.set(k,b);return b.slice(0)}const res=await api('/api/somato/frame/'+sid,{time,selection,language,...display},{raw:true,signal:ctrl.signal});if(res.status===204)return null;const b=await res.arrayBuffer();put(k,b);return b.slice(0)};
  ctrl.frameCache136=cache;
  ctrl.updateFrame=async(time,generation)=>{if(ctrl.closed)return;ctrl.readControls();for(const b of ctrl.root.querySelectorAll('[data-mode]'))b.classList.toggle('active',b.dataset.mode===ctrl.s.mode);$('emptyView').hidden=ctrl.systems.length>0&&!ctrl.s.hidden;if(ctrl.s.hidden||!ctrl.systems.length){ctrl.viewer.clearModels();ctrl.viewer.request();return}
    const display={pbc:ctrl.s.pbcMode||'raw',center_mode:ctrl.s.centerMode||'box',center_selection:ctrl.s.centerSelection||'protein'};
    const jobs=ctrl.systems.map(async sys=>{let seqBuf=null;try{seqBuf=await getFrame(sys.id,time,'protein',sys.language,display)}catch(e){if(!String(e.message).includes('Empty selection'))throw e;seqBuf=await getFrame(sys.id,time,sys.selection,sys.language,display)}const base=seqBuf?{s:sys,packet:decode(seqBuf)}:null;const layers=(ctrl.s.layers[sys.id]||[]).filter(l=>l.enabled!==false);const packets=(await Promise.all(layers.map(async(l,i)=>{const b=await getFrame(sys.id,time,l.selection,l.language,display);return b?{s:sys,l:{...l,representation:(l.representation==='cartoon'&&!/protein/.test(l.selection))?'sticks':l.representation},i,buffer:b,packet:decode(b)}:null}))).filter(Boolean);return {sys,base,packets};});
    const groups=await Promise.all(jobs);if(generation!==ctrl.generation||ctrl.closed)return;const base=new Map(groups.filter(g=>g.base).map(g=>[g.sys.id,g.base])),entries=groups.flatMap(g=>g.packets);for(const g of groups){const p=g.packets[0]?.packet||g.base?.packet;if(p&&document.getElementById('frameInfo_'+g.sys.id))document.getElementById('frameInfo_'+g.sys.id).textContent=`Frame ${p.meta.frame} / ${p.meta.time.toFixed(3)} ps`;}
    const refs=new Map(),transforms=new Map();for(const f of base.values()){const cell=ctrl.s.mode==='groups'?ctrl.cell(f.s):0;if(!refs.has(cell))refs.set(cell,f);if(ctrl.s.align){try{const t=fitPackets(f.packet,refs.get(cell).packet,ctrl.s.fit);const c=f.packet.meta.display_center;t.center=ctrl.s.mode==='overlay'||ctrl.s.mode==='groups'?refs.get(cell).packet.meta.display_center:c?.map((v,j)=>c.reduce((z,x,i)=>z+x*t.rotation[i][j],0)+t.translation[j]);transforms.set(f.s.id,t)}catch(e){const n=document.getElementById('alignmentNote110');if(n)n.textContent='Alignment unavailable for '+f.s.name+': '+e.message}}}
    ctrl.sequenceData=new Map([...base].map(([id,f])=>[id,{meta:f.packet.meta}]));const poreSystems=new Set();const meshes=(await Promise.all(entries.map(async f=>{const t=transforms.get(f.s.id),center=t?.center||f.packet.meta.display_center,highlight=ctrl.s.highlights[f.s.id]||f.l.highlight;const mesh=await ctrl.worker.build(f.buffer,{skipPore121:poreSystems.has(f.s.id),color:'identity',index:ctrl.systems.indexOf(f.s),...f.l,highlight,fadeOthers:!!highlight,fadeOpacity:.15,...(t?{rotation:t.rotation,translation:t.translation}:{}),...(center?{center}:{})},true);poreSystems.add(f.s.id);if(!ctrl.s.centers[f.s.id])ctrl.s.centers[f.s.id]=mesh.center;mesh.cell=ctrl.cell(f.s);mesh.meta.baseId=f.s.id;mesh.noLabel=false;mesh.meta.name=`${f.s.name} / ${f.packet.meta.time.toFixed(2)} ps`;mesh.systemIndex136=ctrl.systems.indexOf(f.s);return mesh}))).filter(Boolean);if(generation!==ctrl.generation||ctrl.closed)return;ctrl.viewer.setModels(meshes,ctrl.s.mode==='overlay'?'overlay':'split');ctrl.viewer.setSelection(ctrl.s.focus?[ctrl.s.focus]:[]);$('timeValue').value=time;$('timeSlider').value=time;$('resourceStatus').textContent=`${base.size} systems / ${meshes.length} layers / ${(ctrl.viewer.bytes()/1048576).toFixed(1)} MiB meshes / frame cache ${(bytes/1048576).toFixed(1)} MiB`;if(!ctrl.s.focus&&ctrl.systems.length)ctrl.s.focus=ctrl.systems[0].id;ctrl.sequenceFor(ctrl.s.focus);
    if(ctrl.playing&&ctrl.timeline?.available){let next=time+ctrl.timeline.step;if(next>ctrl.timeline.end+1e-9)next=ctrl.timeline.start;queueMicrotask(()=>{for(const sys of ctrl.systems){const layers=(ctrl.s.layers[sys.id]||[]).filter(l=>l.enabled!==false);getFrame(sys.id,next,'protein',sys.language,display).catch(()=>{});for(const l of layers)getFrame(sys.id,next,l.selection,l.language,display).catch(()=>{});}});}
  };
  ctrl.play=async()=>{if(!ctrl.timeline?.available)return;ctrl.playing=true;$('playPause').textContent='Pause';while(ctrl.playing&&!ctrl.closed){const t0=performance.now();let next=ctrl.s.time+ctrl.timeline.step;if(next>ctrl.timeline.end+1e-9)next=ctrl.timeline.start;ctrl.s.time=next;await ctrl.requestFrame();const target=1000/Math.max(1,Math.min(60,ctrl.s.fps||24));await new Promise(r=>setTimeout(r,Math.max(0,target-(performance.now()-t0))))}if(!ctrl.closed){$('playPause').textContent='Play';ctrl.changed()}};
  ctrl.onDispose(()=>{cache.clear();bytes=0});
}

function installAllSystemAnalysis136(ctrl){
  const oldShow=ctrl.showAnalysis?.bind(ctrl);if(oldShow)ctrl.showAnalysis=result=>{if(result?.records)result.records=result.records.map((r,i)=>({...r,system_index136:Number.isInteger(r.system_index136)?r.system_index136:ctrl.systems.findIndex(s=>s.id===(r.system||r.sid))}));return oldShow(result)};
  const btn=ctrl.root.querySelector('#runSomaAnalysis');if(!btn)return;const fresh=btn.cloneNode(true);btn.replaceWith(fresh);fresh.textContent='Compute all Systems';fresh.onclick=safe(async()=>{if(!ctrl.systems.length)throw Error('Load at least one System');ctrl.pause();ctrl.running=true;try{const kind=$('somaAnalysisKind').value,all=[];let commonKind=kind;for(let i=0;i<ctrl.systems.length;i++){const sys=ctrl.systems[i];let reply;if(kind==='rmsd')reply=await api('/api/somato/rmsd',{sid:sys.id,fit:$('analysisFit').value||ctrl.s.fit,feature:$('analysisFeature').value||ctrl.s.fit,stride:+$('analysisStride').value||1,start:$('analysisStart').value===''?null:+$('analysisStart').value,end:$('analysisEnd').value===''?null:+$('analysisEnd').value,selection_text:$('analysisSelection').value||'protein and name CA',language:'vmd'});else reply=await api('/api/somato/analyze',{sid:sys.id,kind,selection_text:$('analysisSelection').value||'protein',fit:$('analysisFit').value||'all',feature:$('analysisFeature').value||'all',stride:+$('analysisStride').value||1,start:$('analysisStart').value===''?null:+$('analysisStart').value,end:$('analysisEnd').value===''?null:+$('analysisEnd').value,language:'vmd'});const r=await runJob(reply,ctrl.signal,makeJobUI);for(const row of r.records||[])all.push({...row,id:`${sys.id}:${row.id??row.frame??all.length}`,system:sys.id,system_name:sys.name,system_index136:i});commonKind=r.kind||commonKind;}ctrl.showAnalysis({id:'combined-'+Date.now(),kind:commonKind,mode:'somato.multi-system',records:all,systems:ctrl.systems.map((x,i)=>({id:x.id,name:x.name,color:rgbForIndex(i)}))});}finally{ctrl.running=false;$('jobBox')?.classList.remove('active')}});
}

function installSomaSequenceControls136(ctrl){
  const root=ctrl.root,region=ctrl.sequenceRegion;if(!region||root.querySelector('#somaSequenceControls136'))return;const bar=document.createElement('div');bar.id='somaSequenceControls136';bar.className='sequence-selection136';bar.innerHTML='<b>Sequence / Align</b><button data-all>All Systems ON</button><button data-none>All Systems OFF</button><button data-align>Align non-selected OFF</button>';region.prepend(bar);bar.querySelector('[data-all]').onclick=safe(async()=>{for(const x of ctrl.systems)ctrl.s.groups[x.id]=0;ctrl.s.align=true;$('somaAlign').checked=true;await ctrl.requestFrame();ctrl.changed()});bar.querySelector('[data-none]').onclick=safe(async()=>{ctrl.s.align=false;$('somaAlign').checked=false;await ctrl.requestFrame();ctrl.changed()});const a=bar.querySelector('[data-align]');const paint=()=>{a.classList.toggle('active',!!ctrl.s.alignUnselected136);a.textContent='Align non-selected '+(ctrl.s.alignUnselected136?'ON':'OFF')};a.onclick=safe(async()=>{ctrl.s.alignUnselected136=!ctrl.s.alignUnselected136;ctrl.s.align=true;$('somaAlign').checked=true;paint();await ctrl.requestFrame();ctrl.changed()});paint();
}
