// E5 / design 03 A-1.2 (Rev2 1B): axis controls for a Distribution scatter.  The DATA is never changed; this only sets the axis window
// (Auto / Manual), an optional robust (1-99 percentile) window, and shows how many points are drawn and why others are not.
// plot.settings is the single source of truth (the older "Plot settings" popover edits the same fields), so the bar mirrors it on every draw.
import {notify} from '../core/notify.js';
const fmtN=n=>Number(n).toLocaleString();
const num=v=>{ const x=Number(v); return Number.isFinite(x)?+x.toPrecision(6):null; };
/** @param plot a Distribution  @param host element the bar is placed in front of  @param opts {name, persist(settings), axesOf()} */
export function installAxisBar(plot,before,{name='plot',persist=()=>{}}={}){
  const bar=document.createElement('div'); bar.className='axis-bar'; bar.dataset.plot=name; bar.setAttribute('role','group'); bar.setAttribute('aria-label','Axis range');
  const sel=(a)=>`<select data-axis="${a}" aria-label="${a.toUpperCase()} axis range"><option value="auto">Auto</option><option value="manual">Manual</option></select>`+
    `<input data-r="${a}0" type="number" step="any" hidden aria-label="${a.toUpperCase()} min"><input data-r="${a}1" type="number" step="any" hidden aria-label="${a.toUpperCase()} max">`;
  bar.innerHTML=`<label class="ab-x">X ${sel('x')}</label><label class="ab-y">Y ${sel('y')}</label>`+
    `<label class="inline ab-robust" title="Axis window = 1st to 99th percentile of the plotted values. Points outside the window are not drawn; their values are not changed."><input data-robust type="checkbox"> Robust (1-99%)</label>`+
    `<button type="button" data-reset title="Back to Auto axes, robust off">Reset view</button>`;
  before.parentNode.insertBefore(bar,before);
  // the count goes into the existing tools row (it replaces the hint "Choose 0, 1 or 2 variables" while a graph is shown): no extra row
  const out=document.createElement('output'); out.className='axis-count'; out.setAttribute('aria-live','polite'); const hint=before.querySelector('small'); if(hint) hint.before(out); else before.append(out);
  const q=s=>bar.querySelector(s);
  const lastAxes={x:null,y:null};
  function show(){                       // mirror plot.settings into the controls
    const st=plot.settings;
    for(const a of ['x','y']){
      const r=st[a+'Range'], manual=Array.isArray(r);
      q(`[data-axis=${a}]`).value=manual?'manual':'auto';
      for(const i of [0,1]){ const inp=q(`[data-r=${a}${i}]`); inp.hidden=!manual; if(manual&&document.activeElement!==inp) inp.value=String(num(r[i])); }
    }
    q('[data-robust]').checked=!!st.robust;
    q('.ab-y').hidden=plot.axes.length<2; bar.hidden=plot.axes.length===0; out.hidden=bar.hidden; if(hint) hint.hidden=!bar.hidden;
  }
  function count({shown,finite,total}){
    const missing=total-finite, outside=finite-shown, why=[];
    if(missing>0) why.push(`${fmtN(missing)} without a value`);
    if(outside>0) why.push(`${fmtN(outside)} outside the axis range`);
    const o=out; o.textContent=`${fmtN(shown)} shown / ${fmtN(total)} points`+(why.length?` (${why.join(', ')})`:'');
    o.title=why.length?'Points that are not drawn are listed with the reason. The data is unchanged; use Auto / Reset view to see all points.':'All points are drawn.';
  }
  const prevDraw=plot.onDraw;
  plot.onDraw=info=>{ prevDraw?.(info); show(); count(info); };
  // a manual range belongs to one variable: when the variable on an axis changes, go back to Auto and say so
  const set0=plot.set.bind(plot);
  plot.set=(rows,axes,...rest)=>{
    const patch={}; 
    for(const [i,a] of ['x','y'].entries()){
      if(lastAxes[a]!==null&&lastAxes[a]!==(axes[i]??null)&&Array.isArray(plot.settings[a+'Range'])){ patch[a+'Range']=null; notify.info(`${a.toUpperCase()} axis range was reset to Auto because the variable changed.`,{key:'axis-reset-'+name}); }
      lastAxes[a]=axes[i]??null;
    }
    if(Object.keys(patch).length){ Object.assign(plot.settings,patch); persist({...plot.settings}); }
    return set0(rows,axes,...rest);
  };
  function apply(){
    const val=a=>{ const v=q(`[data-r=${a}]`).value.trim(); return v===''?NaN:Number(v); };   // an empty box is NOT 0
    const rng=a=>q(`[data-axis=${a}]`).value==='manual'?[val(a+'0'),val(a+'1')]:null;
    const ok=r=>!r||(r.every(Number.isFinite)&&r[0]<r[1]);
    const xr=rng('x'), yr=plot.axes.length>1?rng('y'):plot.settings.yRange;
    if(!ok(xr)||!ok(yr)){ notify.warning('Axis range must be two finite numbers, minimum below maximum.',{key:'axis-invalid'}); show(); return; }
    plot.configure({xRange:xr,yRange:yr,robust:q('[data-robust]').checked}); persist({...plot.settings});
  }
  bar.addEventListener('change',e=>{
    const t=e.target;
    if(t.matches('[data-axis]')&&t.value==='manual'){            // start from what is on screen
      const a=t.dataset.axis, ext=plot.extent?.[a];
      if(ext){ q(`[data-r=${a}0]`).value=String(num(ext[0])); q(`[data-r=${a}1]`).value=String(num(ext[1])); }
      for(const i of [0,1]) q(`[data-r=${a}${i}]`).hidden=false;
    }
    apply();
  });
  q('[data-reset]').onclick=()=>{ plot.configure({xRange:null,yRange:null,robust:false}); persist({...plot.settings}); };
  show();
  return {bar,show};
}
