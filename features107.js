/* IkkiTosen 1.0.8 UI/analysis integration layer.
   Keeps 1.0.8 low-memory core while improving panel separation, sequence
   analytics, pore-profile display and workspace switching ergonomics. */
import {$,esc,toast,api} from './common.js';
import {point} from './math.js';

const safe=fn=>(...args)=>Promise.resolve().then(()=>fn(...args)).catch(e=>toast(e?.message||String(e)));

function seqStats(data){
  const cols=data?.columns||[], rows=data?.rows||[];
  const metrics=cols.map((_,j)=>{
    const counts={};
    for(const r of rows){const a=(r.sequence?.[j]||'-').toUpperCase(); if(a!=='-')counts[a]=(counts[a]||0)+1;}
    const entries=Object.entries(counts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
    const total=entries.reduce((s,x)=>s+x[1],0)||1;
    return {counts,total,consensus:entries[0]?.[0]||'-',prob:(entries[0]?.[1]||0)/total};
  });
  const consensus=metrics.map(x=>x.consensus).join('');
  const ranked=rows.map(r=>{
    let distance=0,compared=0;
    for(let j=0;j<metrics.length;j++){
      const a=(r.sequence?.[j]||'-').toUpperCase(),c=metrics[j].consensus;
      if(c==='-'||a==='-')continue;
      compared++; if(a!==c)distance++;
    }
    return {id:r.id,name:r.name,distance,compared,identity:compared?1-distance/compared:0};
  }).sort((a,b)=>a.distance-b.distance||b.identity-a.identity||a.name.localeCompare(b.name));
  return {metrics,consensus,ranked};
}

function heatScale(mode){
  const specs={
    probability:['Occurrence probability','0%','50%','100%'],
    conservation:['Consensus probability','0%','50%','100%'],
    entropy:['Conservation (1 - normalized entropy)','0','0.5','1'],
    hydropathy:['Average Kyte-Doolittle hydropathy','-4.5','0','+4.5'],
    charge:['Average side-chain charge proxy','-1','0','+1'],
  };
  return specs[mode]||specs.probability;
}
function renderHeatLegend(ctrl){
  const mode=ctrl.s.sequenceAnalysisMode||'probability', spec=heatScale(mode);
  let el=ctrl.root.querySelector('#sequenceHeatScale107');
  if(!el){
    el=document.createElement('div');el.id='sequenceHeatScale107';el.className='sequence-heat-scale';
    const toolbar=ctrl.root.querySelector('.sequence-analysis-toolbar');
    if(toolbar)toolbar.insertAdjacentElement('afterend',el); else ctrl.sequenceRegion?.prepend(el);
  }
  el.innerHTML=`<strong>${esc(spec[0])}</strong><div class="sequence-heat-gradient"></div><div class="sequence-heat-values"><span>${spec[1]}</span><span>${spec[2]}</span><span>${spec[3]}</span></div>`;
}
function renderConsensus(ctrl,data){
  const box=ctrl.root.querySelector('#sequenceConsensus107');if(!box||!data)return;
  const s=seqStats(data);ctrl.sequenceConsensus107=s;
  const selected=new Set(ctrl.selected||[]);
  box.innerHTML=`<h4>Consensus sequence</h4><textarea id="consensusText107" readonly rows="3">${esc(s.consensus)}</textarea><div class="row"><small class="grow">Distance = amino-acid mismatches to the consensus over comparable aligned positions.</small><button id="copyConsensus107">Copy</button></div><div class="consensus-rank-list"></div>`;
  box.querySelector('#copyConsensus107').onclick=()=>navigator.clipboard?.writeText(s.consensus).then(()=>toast('Consensus sequence copied.')).catch(()=>{});
  const list=box.querySelector('.consensus-rank-list');
  for(const [i,r] of s.ranked.entries()){
    const b=document.createElement('button');b.className=selected.has(r.id)?'active':'';
    b.innerHTML=`<b>#${i+1}</b> <span class="grow">${esc(r.name)}</span><span>${r.distance} aa</span><small>${(r.identity*100).toFixed(1)}%</small>`;
    b.title=`${r.distance} mismatches / ${r.compared} compared positions`;
    b.onclick=safe(async e=>{if(!(e.ctrlKey||e.metaKey||e.shiftKey))ctrl.selected.clear(); if(ctrl.selected.has(r.id)&&(e.ctrlKey||e.metaKey))ctrl.selected.delete(r.id);else ctrl.selected.add(r.id); ctrl.s.focus=r.id;ctrl.viewer.setSelection(ctrl.selected);ctrl.renderList();ctrl.refreshPlot();await ctrl.sequence(r.id);ctrl.changed();renderConsensus(ctrl,data);});
    list.append(b);
  }
}


function poreProfile(result,ctrl,keyHint=null){
  if(!result)return null;
  const method=String(result.method||result.kind||result.mode||'');
  const pickProfile=src=>{if(!src)return null;if(Array.isArray(src))return {profile:src,center:null};if(typeof src==='object')return src;return null};
  const profiles=result.profiles;
  let chosen=null,key=keyHint||null;
  if(Array.isArray(profiles))chosen={profile:profiles,center:null};
  else if(profiles&&typeof profiles==='object'){
    if(!key&&result.system&&ctrl?.systems?.length){
      const s=ctrl.systems.find(x=>x.id===result.system);
      if(s&&Number.isFinite(ctrl?.s?.time))key=String(Math.max(0,Math.min(s.n_frames-1,Math.round((ctrl.s.time-s.t0_ps)/s.dt_ps))));
    }
    chosen=(key&&pickProfile(profiles[key]))||pickProfile(Object.values(profiles)[0]);
  }
  if(!chosen&&Array.isArray(result.profile))chosen={profile:result.profile,center:result.center||null};
  const profile=chosen?.profile;
  if(!Array.isArray(profile)||!profile.length)return null;
  const axis=result.axis||'z';
  const axisIndex={x:0,y:1,z:2}[axis]??2;
  const baseCenter=Array.isArray(chosen?.center)?chosen.center.map(Number):null;
  const pts=profile.map(p=>{
    const axisValue=Number(p.axis_A??p.axis??p.s??p.z);
    const radius=Number(p.radius_A??p.radius??p.r);
    let xyz=Array.isArray(p.center_A)?p.center_A.map(Number):null;
    if((!xyz||xyz.length!==3||xyz.some(v=>!Number.isFinite(v)))&&baseCenter&&baseCenter.length===3){
      xyz=[baseCenter[0],baseCenter[1],baseCenter[2]];xyz[axisIndex]=axisValue;
    }
    return {axis:axisValue,radius,xyz};
  }).filter(p=>Number.isFinite(p.axis)&&Number.isFinite(p.radius));
  if(!pts.length)return null;
  return {pts,center:baseCenter,axis,method};
}
function currentPoreForView(ctrl){
  return ctrl.currentPoreResult107&&poreProfile(ctrl.currentPoreResult107,ctrl,ctrl.s?.focus)||null;
}
function drawPoreOverlay(ctrl,result){return; /* retained for source compatibility */
  const viewport=ctrl.root.querySelector('.viewport');if(!viewport)return;
  let host=viewport.querySelector('#poreProfileDisplay107');
  if(!host){host=document.createElement('div');host.id='poreProfileDisplay107';host.className='pore-profile-display';viewport.append(host)}
  const p=poreProfile(result,ctrl,ctrl.s?.focus);if(!p){host.hidden=true;return}
  host.hidden=false;
  const lo=Math.min(...p.pts.map(x=>x.axis)),hi=Math.max(...p.pts.map(x=>x.axis)),rmax=Math.max(.1,...p.pts.map(x=>x.radius));
  const H=260,W=158,pad=24,y=v=>pad+(hi-v)/(hi-lo||1)*(H-2*pad),xrad=r=>r/rmax*(W/2-pad-6),cx=W/2;
  const left=p.pts.map(q=>`${cx-xrad(q.radius)},${y(q.axis)}`).join(' '),right=[...p.pts].reverse().map(q=>`${cx+xrad(q.radius)},${y(q.axis)}`).join(' ');
  const minp=p.pts.reduce((a,b)=>a.radius<b.radius?a:b);
  const method=/hole/i.test(p.method)?'HOLE':/chap/i.test(p.method)?'CHAP':'Pore profile';
  host.innerHTML=`<div class="pore-title"><b>${method}</b><span>${esc(p.axis)} axis / radius Å</span></div><svg viewBox="0 0 ${W} ${H}" aria-label="Pore radius along ${esc(p.axis)} axis"><defs><linearGradient id="poreGlow107" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#7cf2ff" stop-opacity="0.92"/><stop offset="100%" stop-color="#7a63ff" stop-opacity="0.42"/></linearGradient></defs><line x1="${cx}" y1="${pad}" x2="${cx}" y2="${H-pad}"/><polygon points="${left} ${right}"/><circle cx="${cx+xrad(minp.radius)}" cy="${y(minp.axis)}" r="3.2"/><text x="4" y="${pad+4}">${hi.toFixed(1)}</text><text x="4" y="${H-pad}">${lo.toFixed(1)}</text><text x="${W-4}" y="${H-pad}" text-anchor="end">rmax ${rmax.toFixed(2)}</text></svg><div class="pore-min">min r = ${minp.radius.toFixed(2)} Å at ${p.axis}=${minp.axis.toFixed(2)} Å</div>`;
}
function setPoreOverlayResult(ctrl,result){
  ctrl.currentPoreResult107=result&&result.profiles?result:null;
  drawPoreOverlay(ctrl,ctrl.currentPoreResult107);
  ctrl.viewer?.request?.();
}
function clearTunnelOverlay(ctrl){const labels=ctrl.root.querySelector('.labels');labels?.querySelectorAll('.pore-tunnel-overlay107').forEach(x=>x.remove())}
function drawTunnelOverlayForModel(labels,m,profile,method){
  if(!m?.viewport||!m?.mvp||!m?.extent||!profile?.pts?.length)return;
  const pts=profile.pts.filter(p=>Array.isArray(p.xyz)&&p.xyz.length===3&&p.xyz.every(Number.isFinite));
  if(pts.length<2)return;
  const [vx,vy,vw,vh]=m.viewport,pxPerA=vh/(2*(m.extent||1));
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.classList.add('pore-tunnel-overlay107');
  svg.setAttribute('viewBox',`0 0 ${vw} ${vh}`);
  Object.assign(svg.style,{left:vx+'px',top:vy+'px',width:vw+'px',height:vh+'px'});
  const defs=document.createElementNS('http://www.w3.org/2000/svg','defs');
  const gid=`poreGrad_${Math.random().toString(36).slice(2)}`;
  defs.innerHTML=`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8ef7ff" stop-opacity="0.95"/><stop offset="50%" stop-color="#37d2ff" stop-opacity="0.68"/><stop offset="100%" stop-color="#8e63ff" stop-opacity="0.38"/></linearGradient><filter id="${gid}_glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3.5" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  svg.append(defs);
  const projected=pts.map(p=>{const q=point(m.mvp,p.xyz);return {x:(q[0]+1)*vw/2,y:(1-q[1])*vh/2,r:Math.max(2,Math.min(42,p.radius*pxPerA)),axis:p.axis,radius:p.radius};}).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(projected.length<2)return;
  const bottleneck=projected.reduce((a,b)=>a.radius<b.radius?a:b);
  const wide=projected.reduce((a,b)=>a.radius>b.radius?a:b);
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  path.setAttribute('d','M '+projected.map(p=>`${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' L '));
  path.setAttribute('class','pore-centerline107');
  path.setAttribute('stroke',`url(#${gid})`);
  path.setAttribute('filter',`url(#${gid}_glow)`);
  svg.append(path);
  for(const p of projected){
    const halo=document.createElementNS('http://www.w3.org/2000/svg','circle');
    halo.setAttribute('cx',p.x);halo.setAttribute('cy',p.y);halo.setAttribute('r',p.r);
    halo.setAttribute('class','pore-halo107'+(p===bottleneck?' bottleneck':'')+(p===wide?' wide':''));
    svg.append(halo);
    const core=document.createElementNS('http://www.w3.org/2000/svg','circle');
    core.setAttribute('cx',p.x);core.setAttribute('cy',p.y);core.setAttribute('r',Math.max(1.4,Math.min(4,p.r*0.18)));
    core.setAttribute('class','pore-core107'+(p===bottleneck?' bottleneck':''));
    svg.append(core);
  }
  const badge=document.createElementNS('http://www.w3.org/2000/svg','g');
  badge.setAttribute('class','pore-badge107');
  const bx=12, by=12, bw=Math.min(170,Math.max(118,vw*0.36)), bh=34;
  const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');
  rect.setAttribute('x',bx);rect.setAttribute('y',by);rect.setAttribute('width',bw);rect.setAttribute('height',bh);rect.setAttribute('rx',8);
  const t1=document.createElementNS('http://www.w3.org/2000/svg','text');t1.setAttribute('x',bx+10);t1.setAttribute('y',by+14);t1.textContent=(/hole/i.test(method)?'HOLE':'PORE')+'  min '+bottleneck.radius.toFixed(2)+' Å';
  const t2=document.createElementNS('http://www.w3.org/2000/svg','text');t2.setAttribute('x',bx+10);t2.setAttribute('y',by+27);t2.textContent='max '+wide.radius.toFixed(2)+' Å';
  badge.append(rect,t1,t2);svg.append(badge);labels.append(svg);
}
function renderTunnelOverlay(ctrl){return; /* superseded by radius-accurate 3D mesh */
  clearTunnelOverlay(ctrl);const result=ctrl.currentPoreResult107,labels=ctrl.root.querySelector('.labels');
  if(!labels||!result||ctrl.s?.sequenceActive||ctrl.s?.drawingHidden)return;
  for(const m of ctrl.viewer?.models||[]){
    const key=result.system?String(Math.max(0,Math.min((ctrl.systems?.find(s=>s.id===result.system)?.n_frames||1)-1,Math.round(((ctrl.s?.time??0)-(ctrl.systems?.find(s=>s.id===result.system)?.t0_ps||0))/((ctrl.systems?.find(s=>s.id===result.system)?.dt_ps)||1))))):m.meta.id;
    const profile=poreProfile(result,ctrl,key)||poreProfile(result,ctrl,m.meta.id)||poreProfile(result,ctrl);
    if(profile)drawTunnelOverlayForModel(labels,m,profile,profile.method||result.method||result.kind||'pore');
  }
}
function bindTunnelOverlay(ctrl){
  const prev=ctrl.viewer.onAfterDraw;
  ctrl.viewer.onAfterDraw=v=>{prev?.(v);renderTunnelOverlay(ctrl)};
}
export function enhanceShowGUN107(ctrl){
  ctrl.s.sequenceZoom??=Number(ctrl.root.querySelector('#seqZoom')?.value||22);
  const sidebar=ctrl.root.querySelector('.compute-sidebar');
  // Explicitly separate sequence and structure analyses.
  for(const sec of sidebar?.querySelectorAll('.section')||[]){
    if(sec.querySelector('#computeCOM')||sec.querySelector('#computeChosen')||sec.querySelector('#computeRMSD'))sec.classList.add('structure-analysis-only107');
  }
  const consensus=document.createElement('div');consensus.id='sequenceConsensus107';consensus.className='section sequence-analysis-only107';consensus.hidden=true;
  const seqOpts=ctrl.root.querySelector('.seq-options'); if(seqOpts)seqOpts.insertAdjacentElement('afterend',consensus); else sidebar?.prepend(consensus);
  const oldUI=ctrl.sequenceUI?.bind(ctrl); if(oldUI)ctrl.sequenceUI=()=>{oldUI();const active=!!ctrl.s.sequenceActive;for(const x of ctrl.root.querySelectorAll('.structure-analysis-only107'))x.hidden=active;for(const x of ctrl.root.querySelectorAll('.sequence-analysis-only107'))x.hidden=!active;const heat=ctrl.root.querySelector('#sequenceHeatScale107');if(heat)heat.hidden=!active;if(active&&ctrl.sequenceResult){renderHeatLegend(ctrl);const heat2=ctrl.root.querySelector('#sequenceHeatScale107');if(heat2)heat2.hidden=false;renderConsensus(ctrl,ctrl.sequenceResult)}};
  const oldRender=ctrl.renderSequenceGrid?.bind(ctrl); if(oldRender)ctrl.renderSequenceGrid=async()=>{await oldRender();renderHeatLegend(ctrl);if(ctrl.sequenceResult)renderConsensus(ctrl,ctrl.sequenceResult)};
  const zoom=ctrl.root.querySelector('#seqZoom');if(zoom){
    const row=document.createElement('div');row.className='seq-zoom-row';zoom.parentNode.insertBefore(row,zoom);row.append(zoom);const minus=document.createElement('button'),plus=document.createElement('button'),value=document.createElement('span');minus.textContent='−';plus.textContent='+';value.className='pill';const update=()=>{value.textContent=`${zoom.value}px`;ctrl.s.sequenceZoom=+zoom.value};update();row.prepend(minus);row.append(value,plus);minus.onclick=safe(async()=>{zoom.value=Math.max(+zoom.min,+zoom.value-2);update();await ctrl.renderSequenceGrid()});plus.onclick=safe(async()=>{zoom.value=Math.min(+zoom.max,+zoom.value+2);update();await ctrl.renderSequenceGrid()});zoom.oninput=safe(async()=>{update();await ctrl.renderSequenceGrid();ctrl.changed()});
  }
  // 1.0.21: pore geometry is drawn in the molecular mesh, not a DOM overlay.
  const oldApplyResult107=ctrl.applyResult?.bind(ctrl);if(oldApplyResult107)ctrl.applyResult=async(r,kind)=>{await oldApplyResult107(r,kind);setPoreOverlayResult(ctrl,r)};
  const oldRebuild107=ctrl.rebuild?.bind(ctrl);if(oldRebuild107)ctrl.rebuild=async(...args)=>{const ans=await oldRebuild107(...args);renderTunnelOverlay(ctrl);return ans};
  ctrl.sequenceUI?.();
}

export function enhanceSomaTO107(ctrl){
  ctrl.s.rightPanel107??='display';
  const left=ctrl.root.querySelector('.sidebar'),right=ctrl.root.querySelector('.compute-sidebar');
  // Move Load system to the left tab.
  const load=[...right.querySelectorAll('.section')].find(x=>x.querySelector('h3')?.textContent.trim()==='Load system');
  if(load){load.classList.add('soma-load-left107');const head=left.querySelector('.section');head?.insertAdjacentElement('afterend',load)}
  // Split right side into Display / Structure analysis.
  const tabs=document.createElement('div');tabs.className='right-mode-tabs107';tabs.innerHTML='<button data-panel="display">Display</button><button data-panel="analysis">Structure analysis</button>';right.prepend(tabs);
  const classify=()=>{for(const sec of right.querySelectorAll(':scope > .section')){const text=sec.textContent||'';const analysis=sec===ctrl.pluginBox||sec.querySelector('#somaAnalysisHistory')||/Trajectory analysis|MDAnalysis compute/.test(text);sec.dataset.rightPanel107=analysis?'analysis':'display';}}
  classify();
  const applyPanel=()=>{classify();for(const sec of right.querySelectorAll(':scope > .section'))sec.hidden=sec.dataset.rightPanel107!==ctrl.s.rightPanel107;for(const b of tabs.querySelectorAll('button'))b.classList.toggle('active',b.dataset.panel===ctrl.s.rightPanel107);ctrl.changed?.()};
  for(const b of tabs.querySelectorAll('button'))b.onclick=()=>{ctrl.s.rightPanel107=b.dataset.panel;applyPanel()};applyPanel();
  // Pore radius overlay for built-in pore / parsed HOLE / CHAP results.
  // 1.0.21: pore geometry is drawn in the molecular mesh, not a DOM overlay.
  const oldShow=ctrl.showAnalysis?.bind(ctrl);if(oldShow)ctrl.showAnalysis=(result,forceShow=true)=>{const ans=oldShow(result,forceShow);setPoreOverlayResult(ctrl,result);return ans};
  const oldUpdate=ctrl.updateFrame?.bind(ctrl);if(oldUpdate)ctrl.updateFrame=async(...args)=>{const ans=await oldUpdate(...args);if(ctrl.currentAnalysis)setPoreOverlayResult(ctrl,ctrl.currentAnalysis);else setPoreOverlayResult(ctrl,null);return ans};
  // Keep moved load panel usable even when right panel changes.
  const oldCards=ctrl.renderCards?.bind(ctrl);if(oldCards)ctrl.renderCards=()=>{oldCards();applyPanel()};
}
