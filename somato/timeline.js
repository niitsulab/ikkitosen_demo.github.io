// Timeline small Window (R3-a, design 03 2): the last flex child of `.center`, below the SubWindow.  The nodes created by somato.js
// (#playPause #previousFrame #nextFrame #timeValue #timeMode #timeSlider #timelineInfo) are MOVED, never rebuilt, so their listeners stay.
// One play implementation (the three older wrappers release136/137/138 are replaced), speed / stride / loop, frame number, keyboard API.
import {ensureUi,clamp,remember} from './ui_state.js';
import {notify} from '../core/notify.js';
const $=(root,id)=>root.querySelector('#'+id);
const make=(tag,props={},...kids)=>{ const e=Object.assign(document.createElement(tag),props); e.append(...kids); return e; };
const dynamic=sys=>sys?.has_trajectory===true||(sys?.has_trajectory==null&&!!sys?.trajectory);
const SPEEDS=[0.25,0.5,1,2,4];

export function mountTimeline(ctrl){
  const root=ctrl.root,center=root.querySelector('.center'),s=ctrl.s,ui=ensureUi(ctrl);
  const old=center?.querySelector(':scope > .timeline')||root.querySelector('#somaDetailTimeline143 .timeline');
  if(!center||!old||root.querySelector('#somaTimeline')) return;
  const tl=ui.timeline;
  if(tl.collapsed==null){ tl.collapsed=window.innerHeight<700; }
  tl.speed=SPEEDS.includes(Number(tl.speed))?Number(tl.speed):1;
  tl.stride=clamp(Math.round(tl.stride),1,1000,1); tl.loop=tl.loop!==false;

  const win=make('section',{id:'somaTimeline',className:'soma-timeline-window'});
  win.setAttribute('aria-label','Timeline'); win.dataset.collapsed='false'; win.dataset.static='false';
  const main=make('div',{className:'tl-row tl-main'}),sub=make('div',{className:'tl-row tl-sub'});
  const grab=id=>{ const n=$(root,id); if(!n) throw new Error('timeline: missing #'+id); return n; };
  const play=grab('playPause'),prev=grab('previousFrame'),next=grab('nextFrame'),slider=grab('timeSlider'),value=grab('timeValue'),mode=grab('timeMode'),info=grab('timelineInfo');
  play.classList.add('tl-play'); prev.title='Previous frame (←)'; next.title='Next frame (→)'; play.title='Play / pause (Space)';
  prev.setAttribute('aria-label','Previous frame'); next.setAttribute('aria-label','Next frame'); play.setAttribute('aria-label','Play'); slider.setAttribute('aria-label','Time'); value.setAttribute('aria-label','Time in ps'); mode.setAttribute('aria-label','Time range mode');
  slider.classList.add('tl-slider'); info.classList.add('timeline-info');
  const unit=make('span',{className:'tl-unit',textContent:'ps'}),timeLabel=make('label',{className:'tl-time'},make('span',{className:'tl-time-name',textContent:'Time'}),value,unit);
  const frame=make('output',{id:'timeFrame',className:'tl-frame',textContent:'frame – / –'}); frame.setAttribute('aria-live','off');
  const collapse=make('button',{id:'timelineCollapse',type:'button',className:'tl-collapse',textContent:'▾',title:'Collapse / expand the timeline'});
  collapse.setAttribute('aria-label','Collapse timeline'); collapse.setAttribute('aria-expanded','true');
  main.append(play,prev,next,slider,timeLabel,frame,collapse);
  const speed=make('select',{id:'timeSpeed'}); for(const v of SPEEDS) speed.add(new Option(v+'×',String(v))); speed.setAttribute('aria-label','Playback speed');
  const stride=make('input',{id:'timeStride',type:'number',min:'1',max:'1000',step:'1',value:'1'}); stride.setAttribute('aria-label','Playback stride in frames');
  const strideInfo=make('small',{id:'timeStrideInfo',className:'tl-stride-info'});
  const loop=make('input',{id:'timeLoop',type:'checkbox'}),note=make('small',{className:'tl-note'});
  sub.append(mode,make('label',{className:'tl-extra'},'Speed ',speed),make('label',{className:'tl-extra'},'Stride ',stride,strideInfo),make('label',{className:'tl-extra'},loop,' Loop'),note,info);
  win.append(main,sub); center.append(win); old.remove();
  root.querySelector('#somaDetailTimeline143')?.remove();

  // ---- state -> DOM -------------------------------------------------------------------------------------------------------------------
  const dyn=()=>ctrl.systems.filter(dynamic);
  const samplesOnly=()=>{ const d=dyn(); return d.length>0&&d.every(x=>x.time_kind==='samples'); };
  const frames=()=>{ const t=ctrl.timeline; if(!t?.available||!(t.step>0)) return {n:0,i:0}; return {n:Math.round((t.end-t.start)/t.step)+1,i:Math.round((s.time-t.start)/t.step)+1}; };
  function paint(){
    const t=ctrl.timeline||{available:false},d=dyn(),isDyn=d.length>0,ok=isDyn&&t.available,samples=samplesOnly();
    win.dataset.static=String(!isDyn); win.dataset.collapsed=String(!!tl.collapsed||!isDyn); win.dataset.samples=String(samples);
    const f=frames(); frame.textContent=ok?`${samples?'sample':'frame'} ${f.i} / ${f.n}`:`${samples?'sample':'frame'} – / –`;
    speed.value=String(tl.speed); stride.value=String(tl.stride); loop.checked=tl.loop;
    collapse.textContent=tl.collapsed?'▴':'▾'; collapse.setAttribute('aria-expanded',String(!tl.collapsed));
    timeLabel.hidden=samples; frame.classList.toggle('is-lead',samples);
    strideInfo.textContent=ok&&!samples&&tl.stride>1?`(Δt ${+(t.step*tl.stride).toPrecision(6)} ps)`:'';
    const lock=!ok||!!ctrl.movieRunning;
    for(const n of [play,prev,next,slider,value,mode,speed,stride,loop]) n.disabled=lock||(n===mode&&!isDyn);
    if(ctrl.movieRunning) play.disabled=true;
    if(!isDyn) info.textContent='Static structure: no time axis';
    else if(samples) info.textContent='Samples: no physical time axis (frame numbers only)';
    note.textContent=isDyn&&!samples&&ok&&d.some(x=>x.time_kind==='samples')?'Some Systems are sample sets: their ps values are nominal.':'';
    play.textContent=ctrl.playing?'Pause':'Play'; play.setAttribute('aria-label',ctrl.playing?'Pause':'Play');
  }
  const setCollapsed=v=>{ tl.collapsed=!!v; remember('ui.timeline',tl); paint(); ctrl.layout?.refresh?.(); ctrl.changed(); };
  collapse.addEventListener('click',()=>setCollapsed(!tl.collapsed),{signal:ctrl.signal});
  speed.addEventListener('change',()=>{ tl.speed=Number(speed.value)||1; remember('ui.timeline',tl); ctrl.changed(); },{signal:ctrl.signal});
  stride.addEventListener('change',()=>{ tl.stride=clamp(Math.round(Number(stride.value)),1,1000,1); remember('ui.timeline',tl); paint(); ctrl.changed(); },{signal:ctrl.signal});
  loop.addEventListener('change',()=>{ tl.loop=loop.checked; remember('ui.timeline',tl); ctrl.changed(); },{signal:ctrl.signal});
  slider.addEventListener('input',paint,{signal:ctrl.signal});

  // previous / next: one frame (the listener of somato.js uses the same step; this one is stride independent and works while playing)
  for(const [btn,dir] of [[prev,-1],[next,1]]) btn.addEventListener('click',e=>{ e.stopImmediatePropagation(); api.step(dir); },{capture:true,signal:ctrl.signal});

  // ---- playback: one implementation ---------------------------------------------------------------------------------------------------
  let token=0;
  ctrl.play=async()=>{
    const t=ctrl.timeline; if(!t?.available||ctrl.playing||ctrl.movieRunning||ctrl.closed) return;
    const my=++token; ctrl.playing=true; paint();
    const target=()=>1000/Math.max(1,Math.min(60,s.fps||24))/tl.speed;
    let deadline=performance.now()+target();
    const advance=n=>{ const tt=ctrl.timeline,span=tt.end-tt.start+tt.step; let v=s.time+tt.step*n; if(v>tt.end+1e-9){ if(!tl.loop) return null; if(span>0) while(v>tt.end+1e-9) v-=span; } return Math.max(tt.start,v); };
    try{
      while(ctrl.playing&&!ctrl.closed&&my===token){
        const lag=Math.max(0,performance.now()-deadline),skip=Math.min(8,1+Math.floor(lag/target()));   // slow render: skip ahead, never queue frames
        const v=advance(skip*tl.stride);
        if(v==null){ s.time=ctrl.timeline.end; await ctrl.requestFrame(); break; }
        s.time=v; await ctrl.requestFrame();
        if(my!==token) break;
        deadline+=skip*target();
        const wait=Math.min(target(),deadline-performance.now()); if(wait>0) await new Promise(r=>setTimeout(r,wait)); else deadline=performance.now();
      }
    }catch(e){ if(e?.name!=='AbortError') notify.error('Playback stopped: '+(e?.message||e)); }
    finally{ if(my===token){ ctrl.playing=false; if(!ctrl.closed){ paint(); ctrl.changed(); } } }
  };
  ctrl.pause=()=>{ token++; ctrl.playing=false; paint(); };

  // ---- keyboard API (bound in somato/keys.js) -----------------------------------------------------------------------------------------
  const api=ctrl.timelineApi={
    enabled:()=>dyn().length>0&&!!ctrl.timeline?.available&&!ctrl.movieRunning,
    togglePlay:()=>{ if(!api.enabled()) return; ctrl.playing?ctrl.pause():ctrl.play(); },
    step(n){ const t=ctrl.timeline; if(!api.enabled()) return; ctrl.pause();
      return ctrl.seek(clamp(s.time+n*t.step,t.start,t.end,t.start)).then(()=>paint()); },
    toStart(){ if(api.enabled()) return ctrl.seek(ctrl.timeline.start).then(()=>paint()); },
    toEnd(){ if(api.enabled()) return ctrl.seek(ctrl.timeline.end).then(()=>paint()); },
    paint,setCollapsed,state:()=>({...tl}),
  };

  // ---- refresh hooks (direct wraps: the controller has no hook set while the constructor runs) ----------------------------------------
  const wrapAfter=(name,fn)=>{ const base=ctrl[name]?.bind(ctrl); if(!base) return; ctrl[name]=(...a)=>{ const r=base(...a); if(r&&typeof r.then==='function') return r.then(v=>{fn(); return v;}); fn(); return r; }; };
  wrapAfter('setTimeline',paint);
  const baseUpdate=ctrl.updateFrame.bind(ctrl);
  ctrl.updateFrame=async(...a)=>{ frame.classList.add('is-busy'); try{ return await baseUpdate(...a); } finally{ frame.classList.remove('is-busy'); paint(); } };
  paint();
}
