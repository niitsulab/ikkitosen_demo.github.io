// Analysis window display (stage D result key `window`): which time range, stride and frame count produced the result on screen, per System, and a
// warning when the Systems were analysed over different windows (design 02 6.9 / the "same window" rule: comparisons need equal windows).
const r=(v,d)=>Math.round(Number(v)*10**d)/10**d;
export const signature=w=>[r(w.start_ps,6),r(w.end_ps,6),w.stride,r(w.dt_ps,9),w.n_frames_used].join('|');
const span=ps=>Math.abs(ps)>=1000?`${+(ps/1000).toPrecision(6)} ns`:`${+Number(ps).toPrecision(6)} ps`;
export function windowText(w){
  if(w.label) return w.label;
  return `${span(w.start_ps)}–${span(w.end_ps)}, stride ${w.stride} (Δt ${span(w.effective_dt_ps)}), ${Number(w.n_frames_used).toLocaleString()} frames`;
}
/** windows recorded with a result: combined results carry `windows`, single-System results `window` */
export const windowsOf=result=>Array.isArray(result?.windows)?result.windows:(result?.window?[result.window]:[]);
/** {state:'none'|'same'|'differ', lines:[string], note} */
export function describe(result,systems=[]){
  const ws=windowsOf(result);
  if(!ws.length) return {state:'none',lines:[],note:'No analysis window was recorded with this result (older result or custom analysis).'};
  const distinct=new Set(ws.map(signature)).size,name=w=>w.system_name||systems.find(s=>s.id===w.system)?.name||w.system||'';
  const lines=ws.map(w=>`${ws.length>1?name(w)+': ':''}${windowText(w)}`);
  return {state:distinct>1?'differ':'same',lines,note:distinct>1?'The Systems were analysed over different windows: values are not directly comparable.':''};
}
/** Periodic-boundary reports recorded with a result (`pbc`: one object, or one per System).
 *  {state:'none'|'ok'|'warn', lines:[string]}.  'warn': a built-in (raw-coordinate) analysis saw molecules cut by the boundary. */
export function pbcOf(result){const p=result?.pbc; return Array.isArray(p)?p:(p?[p]:[]);}
export function describePbc(result,systems=[]){
  const ps=pbcOf(result); if(!ps.length) return {state:'none',lines:[]};
  const name=p=>p.system_name||systems.find(s=>s.id===p.system)?.name||p.system||'';
  const lines=[]; let warn=false;
  for(const p of ps){
    const who=ps.length>1&&name(p)?name(p)+': ':'';
    if(p.applied){
      const raw=p.raw_split||p,sp=raw.split_frames;
      lines.push(`${who}Made whole across the periodic boundary (method ${p.method})${p.frames_without_box?`, ${p.frames_without_box} frames without a box left raw`:''}${sp!=null?`; ${sp} of ${raw.checked_frames} frames had molecules cut by the boundary in the raw coordinates`:''}.`);
    }else if(p.split_frames>0){
      warn=true; lines.push(`${who}${p.split_frames} of ${p.checked_frames} frames have molecules cut by the periodic boundary (raw coordinates).`);
    }
  }
  if(warn) lines.push('Molecules are split across the periodic boundary: the built-in result uses raw coordinates. Use the PBC-corrected analysis (Fitted RMSD (PBC)).');
  return {state:warn?'warn':(lines.length?'ok':'none'),lines};
}
export function installWindowInfo(ctrl){
  const graph=ctrl.root.querySelector('.soma-analysis'); if(!graph||graph.querySelector('#analysisWindow')) return;
  const box=Object.assign(document.createElement('div'),{id:'analysisWindow',className:'analysis-window'}); box.setAttribute('role','status');
  const bar=graph.querySelector('#graphSizeBar'); (bar?bar.after.bind(bar):graph.prepend.bind(graph))(box);
  const paint=()=>{
    const d=describe(ctrl.currentAnalysis,ctrl.systems); box.dataset.state=d.state; box.replaceChildren();
    if(!ctrl.currentAnalysis){ box.hidden=true; return; }
    box.hidden=false; box.title=[...d.lines,d.note].filter(Boolean).join('\n');
    box.append(Object.assign(document.createElement('b'),{textContent:'Window '}));
    box.append(Object.assign(document.createElement('span'),{className:d.lines.length?'window-line':'muted',textContent:d.lines.length?d.lines.join('  |  '):d.note}));
    if(d.state==='differ') box.append(Object.assign(document.createElement('span'),{className:'window-warn',textContent:'  Windows differ: not directly comparable.'}));
  };
  const pbcBox=Object.assign(document.createElement('div'),{id:'analysisPbc',className:'analysis-window analysis-pbc'}); pbcBox.setAttribute('role','status'); box.after(pbcBox);
  const paintPbc=()=>{
    const d=describePbc(ctrl.currentAnalysis,ctrl.systems); pbcBox.dataset.state=d.state; pbcBox.replaceChildren();
    pbcBox.hidden=!ctrl.currentAnalysis||d.state==='none'; if(pbcBox.hidden) return;
    pbcBox.title=d.lines.join('\n');
    pbcBox.append(Object.assign(document.createElement('b'),{textContent:'PBC '}));
    pbcBox.append(Object.assign(document.createElement('span'),{className:d.state==='warn'?'window-warn':'window-line',textContent:d.lines.join(' ')}));
  };
  const base=ctrl.showAnalysis?.bind(ctrl); if(base) ctrl.showAnalysis=(...a)=>{ const out=base(...a); paint(); paintPbc(); return out; };
  ctrl.paintAnalysisWindow=()=>{paint();paintPbc();}; paint(); paintPbc();
}
