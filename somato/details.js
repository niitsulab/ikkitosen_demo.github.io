// SomaTO lower SubWindow (design 03 3.8 / 3.9 / 3.11 / 3.4): tabs Sequence view / Align residues / Analysis, the ON/OFF buttons in Display (4A),
// the vertical splitter between the 3D view and the SubWindow (4D) and the Graph size bar (2B).  Existing nodes are moved, never cloned.
import {ensureUi,clamp,remember} from './ui_state.js';
const get=(root,id)=>root.querySelector('#'+id);
const make=(tag,props={},...kids)=>{ const e=Object.assign(document.createElement(tag),props); e.append(...kids); return e; };
const TABS=[['sequence','Sequence view','Sequence'],['align','Align residues','Align'],['analysis','Analysis','Analysis']];

export function mountDetails(ctrl){
  const root=ctrl.root,s=ctrl.s,ui=ensureUi(ctrl),center=root.querySelector('.center'),viewport=center?.querySelector('.viewport');
  const header=get(root,'somaSequenceHeader138'),sequences=get(root,'systemSequences'),scroller=get(root,'somaSequenceScroll140');
  const align=root.querySelector('.alignment-strip-panel110'),graph=root.querySelector('.soma-analysis');
  if(!center||!viewport||!header||!sequences||!align||!graph) return;
  const host=make('section',{id:'somaDetails143',className:'soma-details143'});
  const nav=make('div',{className:'soma-detail-tabs143'}); nav.setAttribute('role','tablist'); nav.setAttribute('aria-label','Detail views');
  const panels={};
  for(const [id,label] of TABS){
    const b=make('button',{type:'button',textContent:label,id:'detailTab-'+id}); b.dataset.detailTab=id; b.dataset.detailTab143=id; b.setAttribute('role','tab'); b.setAttribute('aria-controls','somaDetail'+TABS.find(t=>t[0]===id)[2]+'143');
    nav.append(b);
    const pane=make('div',{className:'soma-detail-panel143',id:'somaDetail'+TABS.find(t=>t[0]===id)[2]+'143'}); pane.dataset.detailPanel=id; pane.dataset.detailPanel143=id; pane.setAttribute('role','tabpanel'); pane.setAttribute('aria-labelledby',b.id);
    panels[id]=pane;
    // R10.2 D20: the tab is a panel toggle. OFF tab -> open it; the open tab again -> close it; another ON tab -> switch to it.
    b.addEventListener('click',()=>{const v=ui.detail.visible;
      if(v[id]===false){v[id]=true;activate(id,false);}
      else if(ui.detail.tab===id){v[id]=false;activate(id,false);}
      else activate(id,false);
      remember('ui.detail.visible',v);ctrl.paintDetailToggles?.();ctrl.changed();window.dispatchEvent(new Event('resize'));},{signal:ctrl.signal});
  }
  nav.addEventListener('keydown',e=>{      // WAI-ARIA tabs: left / right move between the visible tabs
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight') return;
    const ids=[...nav.querySelectorAll('[data-detail-tab]:not([hidden])')].map(b=>b.dataset.detailTab); if(!ids.length) return;
    const i=ids.indexOf(ui.detail.tab),n=ids[(i+(e.key==='ArrowRight'?1:ids.length-1)+ids.length)%ids.length];
    activate(n,true); nav.querySelector(`[data-detail-tab="${n}"]`)?.focus(); e.preventDefault(); e.stopPropagation();
  });
  const empty=make('p',{id:'analysisEmpty',className:'empty-state',textContent:'No analysis results yet. Use the Analysis tab on the left to compute one.'});
  host.append(nav,panels.sequence,panels.align,panels.analysis); viewport.after(host);
  panels.sequence.append(header,sequences); if(scroller) panels.sequence.append(scroller);
  panels.align.append(align);
  panels.analysis.append(graph,empty);          // graph first: `.soma-analysis[hidden] ~ #analysisEmpty` (CSS) shows the empty state
  const vis=ui.detail.visible;
  const allowed=()=>({sequence:vis.sequence!==false,align:vis.align!==false,analysis:vis.analysis!==false});
  function activate(want,save=false){
    const v=allowed(),any=v.sequence||v.align||v.analysis;
    host.hidden=false; host.classList.toggle('collapsed143',!any);   // R10.2 D20: with every panel OFF only the tab strip stays (to re-open a panel)
    const id=v[want]?want:(v.sequence?'sequence':v.align?'align':v.analysis?'analysis':'sequence');
    ui.detail.tab=id;
    for(const b of nav.querySelectorAll('[data-detail-tab]')){
      const key=b.dataset.detailTab,on=key===id; b.hidden=false; b.classList.toggle('off143',!v[key]); b.classList.toggle('active',on&&any&&v[key]); b.setAttribute('aria-selected',String(on)); b.tabIndex=on?0:-1; }
    for(const p of host.querySelectorAll('[data-detail-panel]')) p.hidden=!any||p.dataset.detailPanel!==id;
    if(id==='analysis') requestAnimationFrame(()=>ctrl.analysisPlot?.draw?.());
    ctrl.applySomaVisibility142?.();
    ctrl.layout?.refresh?.();
    if(save) ctrl.changed();
  }
  ctrl.applyDetailTabs=()=>activate(ui.detail.tab); ctrl.applyDetailTabs143=ctrl.applyDetailTabs;
  ctrl.showDetailTab=(id,save=true)=>{ vis[id]=true; activate(id,save); };
  // a finished analysis opens the Analysis tab (not while the saved last result is being restored at start-up)
  const base=ctrl.showAnalysis?.bind(ctrl);
  if(base) ctrl.showAnalysis=(...a)=>{
    const r=base(...a);
    if(!ctrl.initializing&&ctrl.currentAnalysis){
      ctrl.showDetailTab('analysis',false);
      {const want=Math.min(520,Math.round(innerHeight*0.5));if(ui.detail.height<want&&ctrl.layout){ ui.detail.height=ctrl.layout.limit(want); ctrl.layout.refresh(); }}   // a graph needs room: grow a small SubWindow once, the splitter still overrides it
    }
    return r;
  };
  const init=ctrl.init.bind(ctrl); ctrl.init=async(...a)=>{ ctrl.initializing=true; try{ return await init(...a); } finally{ ctrl.initializing=false; } };
  activate(ui.detail.tab);
}

export function installDetailToggles(ctrl){
  const root=ctrl.root,ui=ensureUi(ctrl),comp=root.querySelector('.component-toggles137'); if(!comp||root.querySelector('[data-detail-toggle]')) return;
  // R10.2 D13: a "Panels" category directly above Camera (the three buttons are moved here, not duplicated)
  const cat=make('div',{className:'panels-cat137'}),grid=make('div',{className:'two panels-toggles137'}); cat.append(make('label',{textContent:'Panels'}),grid);
  const camera=root.querySelector('.fit10'); if(camera) camera.before(cat); else comp.after(cat);
  {const host=comp.parentElement;const keep=()=>{const cam=host.querySelector(':scope>.fit10');if(cam&&cat.nextElementSibling!==cam)cam.before(cat);};   // Camera may be built after this runs and other modules insert sections: stay directly above it
    const mo=new MutationObserver(keep);mo.observe(host,{childList:true});ctrl.signal.addEventListener('abort',()=>mo.disconnect());keep();}
  const vis=ui.detail.visible,buttons=[];
  for(const [key,label,tag] of TABS){
    const b=make('button',{type:'button',id:'soma'+tag+'Toggle'}); b.dataset.detailToggle=key; grid.append(b); buttons.push([key,label,b]);
    const paint=()=>{ const on=vis[key]!==false; b.textContent=`${label} ${on?'ON':'OFF'}`; b.classList.toggle('active',on); b.setAttribute('aria-pressed',String(on)); };
    b.addEventListener('click',()=>{ vis[key]=!(vis[key]!==false); ctrl.applyDetailTabs(); remember('ui.detail.visible',vis); for(const [,, x] of buttons) x.dispatchEvent(new Event('repaint')); ctrl.changed(); },{signal:ctrl.signal});
    b.addEventListener('repaint',paint); paint();
  }
  ctrl.paintDetailToggles=()=>buttons.forEach(([,,b])=>b.dispatchEvent(new Event('repaint')));
  const old=ctrl.showDetailTab; ctrl.showDetailTab=(...a)=>{ old(...a); ctrl.paintDetailToggles(); };
}

export function installDetailSplitter(ctrl){
  const root=ctrl.root,ui=ensureUi(ctrl),center=root.querySelector('.center'),details=get(root,'somaDetails143'),tl=get(root,'somaTimeline'),viewport=center?.querySelector('.viewport');
  if(!center||!details||!viewport||get(root,'somaDetailSplitter')) return;
  const sp=make('div',{id:'somaDetailSplitter',className:'soma-detail-splitter',tabIndex:0});
  sp.setAttribute('role','separator'); sp.setAttribute('aria-orientation','horizontal'); sp.setAttribute('aria-label','Resize the 3D view and the detail panel'); sp.setAttribute('aria-valuemin','120');
  viewport.after(sp);
  const MIN=120,VIEW_MIN=180,SP=7;
  const maxH=()=>Math.max(MIN,center.clientHeight-(tl?.offsetHeight||0)-VIEW_MIN-SP-(center.querySelector(':scope > .toolbar')?.offsetHeight||0));
  const limit=h=>Math.min(Math.max(MIN,Number(h)||260),maxH());
  const paint=()=>{
    const h=limit(ui.detail.height);
    center.style.setProperty('--soma-detail-height',h+'px');
    sp.setAttribute('aria-valuenow',String(Math.round(h))); sp.setAttribute('aria-valuemax',String(Math.round(maxH())));
    sp.hidden=details.hidden;
    ctrl.viewer?.request?.();
  };
  let drag=null;
  sp.addEventListener('pointerdown',e=>{ if(e.button!==0) return; e.preventDefault(); drag={id:e.pointerId,y:e.clientY,base:limit(ui.detail.height)}; sp.setPointerCapture?.(e.pointerId); sp.classList.add('dragging'); document.body.classList.add('is-dragging-splitter'); },{signal:ctrl.signal});
  sp.addEventListener('pointermove',e=>{ if(!drag||e.pointerId!==drag.id) return; ui.detail.height=limit(drag.base-(e.clientY-drag.y)); paint(); },{signal:ctrl.signal});   // dragging down shrinks the SubWindow
  const end=()=>{ if(!drag) return; drag=null; sp.classList.remove('dragging'); document.body.classList.remove('is-dragging-splitter'); paint(); remember('ui.detail.height',ui.detail.height); ctrl.analysisPlot?.draw?.(); ctrl.changed(); };
  for(const ev of ['pointerup','pointercancel','lostpointercapture']) sp.addEventListener(ev,end,{signal:ctrl.signal});
  sp.addEventListener('keydown',e=>{
    const step=e.shiftKey?50:10; let h=limit(ui.detail.height);
    if(e.key==='ArrowUp') h+=step; else if(e.key==='ArrowDown') h-=step; else if(e.key==='Home') h=MIN; else if(e.key==='End') h=maxH(); else return;
    e.preventDefault(); e.stopPropagation(); ui.detail.height=limit(h); paint(); remember('ui.detail.height',ui.detail.height); ctrl.analysisPlot?.draw?.(); ctrl.changed();
  },{signal:ctrl.signal});
  const ro=new ResizeObserver(()=>paint()); ro.observe(center); ctrl.signal.addEventListener('abort',()=>ro.disconnect());
  ctrl.layout={refresh:paint,limit,maxH};
  paint();
}

export function installGraphSize(ctrl){
  const root=ctrl.root,ui=ensureUi(ctrl),graph=root.querySelector('.soma-analysis'); if(!graph||get(root,'graphSizeBar')) return;
  const g=ui.graph;
  const bar=make('div',{id:'graphSizeBar',className:'graph-size-bar'});
  bar.innerHTML='<label>Width <input id="graphWidth" type="number" min="60" max="100" step="5" aria-label="Graph width in percent"> %</label><label>Height <input id="graphHeight" type="number" min="160" max="600" step="10" aria-label="Graph height in pixels"> px</label><button id="graphSizeReset" type="button">Reset</button>';
  graph.prepend(bar);
  const w=bar.querySelector('#graphWidth'),h=bar.querySelector('#graphHeight');
  const paint=()=>{
    g.width=clamp(g.width,60,100,100); g.height=clamp(g.height,160,600,220);
    graph.style.setProperty('--graph-w',g.width+'%'); graph.style.setProperty('--graph-h',g.height+'px');
    if(document.activeElement!==w) w.value=g.width; if(document.activeElement!==h) h.value=g.height;   // never overwrite what is being typed
    ctrl.analysisPlot?.draw?.();
  };
  const commit=()=>{ remember('ui.graph',g); ctrl.changed(); };
  w.addEventListener('change',()=>{ g.width=w.value; paint(); w.value=g.width; commit(); },{signal:ctrl.signal});
  h.addEventListener('change',()=>{ g.height=h.value; paint(); h.value=g.height; commit(); },{signal:ctrl.signal});
  bar.querySelector('#graphSizeReset').addEventListener('click',()=>{ g.width=100; g.height=220; paint(); w.value=100; h.value=220; commit(); },{signal:ctrl.signal});
  paint(); w.value=g.width; h.value=g.height;
  // R10.2 D19: Reset view + current-time cursor on the analysis graph (the plot already has wheel zoom and Shift+drag pan)
  const rv=make('button',{type:'button',id:'graphViewReset',textContent:'Reset view',title:'Restore the full time / value range of the graph'});
  bar.querySelector('#graphSizeReset').after(rv);
  rv.addEventListener('click',()=>{const a=ctrl.analysisPlot;if(!a)return;a.settings.xRange=null;a.settings.yRange=null;a.draw();},{signal:ctrl.signal});
  const hook=()=>{const a=ctrl.analysisPlot;if(!a||a._cursor143)return;a._cursor143=true;const base=a.draw.bind(a);
    a.draw=function(){base();try{const st=a.state,t=ctrl.s.time;if(!st||!st.axes||st.axes[0]!=='time'||!Number.isFinite(t)||!a.pw)return;
      const [x0,x1]=st.extent.x;if(!(t>=x0&&t<=x1))return;const dpr=Math.min(devicePixelRatio||1,2),ctx=a.ctx,x=st.pad.l+(t-x0)/(x1-x0)*st.plotWidth;
      ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.strokeStyle='#e8b04a';ctx.lineWidth=1.5;ctx.setLineDash([5,3]);ctx.beginPath();ctx.moveTo(x,st.pad.t);ctx.lineTo(x,st.pad.t+st.plotHeight);ctx.stroke();ctx.restore();
      a.cursorX=x;}catch(e){console.error(e);}};};
  hook();
  const sa=ctrl.showAnalysis;if(sa)ctrl.showAnalysis=(...x)=>{const r=sa.apply(ctrl,x);hook();ctrl.analysisPlot?.draw?.();return r;};
  const rf=ctrl.requestFrame;if(rf)ctrl.requestFrame=async(...x)=>{const r=await rf.apply(ctrl,x);ctrl.analysisPlot?.draw?.();return r;};
}
