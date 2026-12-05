// E5 / design 03 6.5 + 6.6: registry-driven metric columns.  The list of metrics comes from GET /api/metrics, the values from GET /api/designs?columns=,
// colour follows MetricDef.direction (none = no colour, no implied good/bad), the origin is always shown (RMSD (somato)), missing values are "–" (never 0).
// The values are merged into ctrl.extra, so the scatter, the filters and "Color by" see them as ordinary variables.
import {api} from '../core/api.js';
import {notify} from '../core/notify.js';
import * as theme from '../core/theme.js';
import {setLabel,label} from '../plot.js';
const MAX_LIST=4;
const el=(tag,props={},...kids)=>{ const e=Object.assign(document.createElement(tag),props); e.append(...kids); return e; };
// 5-step sequential ramps (viridis-like, safe for common colour-vision differences); the text colour is chosen for contrast
const RAMP={dark:['#3b4a8f','#31799b','#27a08b','#7fcf6a','#e6e04d'],light:['#c8d4f2','#9bc3de','#7fd1b9','#bfe38f','#f4ee8a']};
export const isInternal=k=>/^system_index/i.test(k);
export function fmtValue(def,v){
  if(v==null||!Number.isFinite(Number(v))) return '–';
  const m=/^\.(\d+)([gf])$/.exec(def?.fmt||'.3g'), n=m?+m[1]:3, x=Number(v);
  return m&&m[2]==='f'?x.toFixed(n):String(Number(x.toPrecision(n)));
}
export function colorFor(def,v,range,mode=theme.effective?.()||'dark'){
  if(!def||def.direction==='none'||v==null||!Number.isFinite(Number(v))||!range||!(range[1]>range[0])) return null;
  let t=Math.min(1,Math.max(0,(Number(v)-range[0])/(range[1]-range[0]))); if(def.direction==='lower') t=1-t;
  const r=RAMP[mode==='light'?'light':'dark']; const bg=r[Math.min(r.length-1,Math.floor(t*r.length))];
  return {bg,fg:theme.readableText(bg).color};
}
export const keyOf=(c,defs)=>{ const d=defs.byId[c.id]; return (c.origin&&(c.origin==='somato'||(d?.origins?.length||0)>1))?`${c.id} (${c.origin})`:c.id; };
export const nameOf=(c,defs)=>{ const d=defs.byId[c.id]; const k=keyOf(c,defs); return k===c.id?(d?.label||c.id):`${d?.label||c.id} (${c.origin})`; };

export async function installColumns(ctrl,pre={}){
  const s=ctrl.s; s.list143??={columns:[]}; if(!Array.isArray(s.list143.columns)) s.list143.columns=[];
  const sec=document.getElementById('modelCount')?.closest('.section'); if(!sec||sec.querySelector('#columnsButton143')) return;
  const head=sec.querySelector('.row.spread')||sec.firstElementChild;
  const btn=el('button',{type:'button',id:'columnsButton143',textContent:'Columns',title:'Choose the metrics shown in the list and offered in graphs and filters'}); btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-controls','columnsPop143');
  head.insertBefore(btn,document.getElementById('modelCount'));
  const pop=el('div',{id:'columnsPop143',className:'columns-pop143',hidden:true}); pop.setAttribute('role','group'); pop.setAttribute('aria-label','Columns'); sec.classList.add('has-columns143'); sec.append(pop);
  let defs={list:[],byId:{}}, loaded=false; const mergedKeys=new Set();
  const cols=()=>s.list143.columns;
  async function loadDefs(){
    const r=await api('/api/metrics'); defs.list=(r.metrics||[]).filter(d=>d.level==='design'||d.level===undefined); defs.byId=Object.fromEntries(defs.list.map(d=>[d.id,d])); defs.default_axes=r.default_axes; loaded=true;
    for(const c of cols()) setLabel(keyOf(c,defs),nameOf(c,defs));
  }
  const entries=()=>{ const out=[]; for(const d of defs.list) for(const o of (d.origins||[])) if(o&&!isInternal(d.id)) out.push({id:d.id,origin:o}); return out; };
  // ---- values
  async function fetchValues(){
    const want=cols().filter(c=>defs.byId[c.id]); const byOrigin=new Map();
    for(const c of want){ const a=byOrigin.get(c.origin||'')||[]; a.push(c); byOrigin.set(c.origin||'',a); }
    // drop the keys of columns that are gone (merged keys are tracked here: analysis merges copy the objects), then merge
    const keys=new Set(want.map(c=>keyOf(c,defs)));
    for(const k of [...mergedKeys]) if(!keys.has(k)){ for(const ex of ctrl.extra.values()) delete ex[k]; mergedKeys.delete(k); }
    for(const [origin,cs] of byOrigin){
      for(let offset=0;;){
        const r=await api(`/api/designs?columns=${encodeURIComponent(cs.map(c=>c.id).join(','))}${origin?'&origin='+encodeURIComponent(origin):''}&limit=20000&offset=${offset}`);
        for(const it of r.items){ const ex=ctrl.extra.get(it.id)||{};
          for(const c of cs){ const k=keyOf(c,defs), v=it[c.id]; if(v==null) delete ex[k]; else ex[k]=v; mergedKeys.add(k); } ctrl.extra.set(it.id,ex); }
        offset+=r.items.length; if(!r.items.length||offset>=r.total) break;
      }
    }
    for(const c of want) setLabel(keyOf(c,defs),nameOf(c,defs));
  }
  async function refresh({redraw=true}={}){
    if(!loaded) await loadDefs();
    await fetchValues(); ctrl.variables(); if(redraw){ ctrl.refreshPlot(); ctrl.renderList(); }
    if(!pop.hidden) paintPop();
  }
  // ---- list cells (chips on the second line of every visible row)
  let rangeCache=null;
  function rangeOf(c){
    const d=defs.byId[c.id], k=keyOf(c,defs);
    if(Array.isArray(d?.range)&&d.range.length===2&&d.range.every(Number.isFinite)) return d.range;
    if(rangeCache?.rows!==ctrl.filtered) rangeCache={rows:ctrl.filtered,r:{}};
    if(!rangeCache.r[k]){ const v=ctrl.filtered.map(r=>ctrl.extra.get(r.id)?.[k]).filter(Number.isFinite).sort((a,b)=>a-b); rangeCache.r[k]=v.length?[v[Math.floor(.02*(v.length-1))],v[Math.ceil(.98*(v.length-1))]]:null; }
    return rangeCache.r[k];
  }
  const provCache=new Map();
  async function provenance(designId,c){
    const key=designId; if(!provCache.has(key)) provCache.set(key,api(`/api/designs/${encodeURIComponent(designId)}/metrics`).catch(()=>null));
    const r=await provCache.get(key); if(!r) return '';
    const m=r.metrics.find(x=>x.metric_id===c.id&&x.origin===c.origin&&x.is_current)||r.metrics.find(x=>x.metric_id===c.id&&x.origin===c.origin);
    if(!m||m.window_start_ps==null) return '';
    const sel=m.selection?` · selection ${m.selection}`:'', ref=m.reference?` · reference ${m.reference}`:'';
    return `\nwindow ${m.window_start_ps}-${m.window_end_ps} ps · ${m.n_frames??'?'} frames${m.stride?` · stride ${m.stride}`:''}${sel}${ref}${m.system_id?` · system ${m.system_id}`:''}`;
  }
  function paintRows(){
    const listed=cols().filter(c=>c.list&&defs.byId[c.id]).slice(0,MAX_LIST); const rows=document.querySelectorAll('#modelRows .model-row');
    for(const row of rows){
      row.querySelector('.metric-chips143')?.remove(); if(!listed.length) continue;
      const ex=ctrl.extra.get(row.dataset.id)||{}, chips=el('div',{className:'metric-chips143'});
      for(const c of listed){
        const d=defs.byId[c.id], k=keyOf(c,defs), v=ex[k]??ctrl.byId?.get(row.dataset.id)?.[c.id];
        const cell=el('span',{className:'cell-metric143',textContent:fmtValue(d,v)}); cell.dataset.metric=k;
        cell.title=`${nameOf(c,defs)}${d.unit?' ['+d.unit+']':''} · origin: ${c.origin||'—'}${v==null?' · missing':''}`;
        const col=c.color==='off'?null:colorFor(d,v,rangeOf(c)); if(col){ cell.style.background=col.bg; cell.style.color=col.fg; cell.classList.add('colored'); }
        if(c.origin==='somato') cell.addEventListener('pointerenter',async()=>{ if(cell.dataset.prov) return; cell.dataset.prov='1'; cell.title+=await provenance(row.dataset.id,c); },{once:true});
        chips.append(cell);
      }
      row.querySelector('.grow')?.append(chips);
    }
  }
  const rl=ctrl.renderList.bind(ctrl); ctrl.renderList=(...a)=>{ const out=rl(...a); try{ paintRows(); }catch(e){ console.error('[columns]',e); } return out; };
  // release138 limits the variable lists to 3 fixed names; the chosen columns are added back to the scatter tabs, the filter list and "Color by"
  const v0=ctrl.variables.bind(ctrl);
  ctrl.variables=(...a)=>{
    const snap={filters:{...(s.filters||{})},axes:[...(s.axes||[])],color:s.color};
    const out=v0(...a);
    const mine=[...mergedKeys].filter(k=>[...ctrl.extra.values()].some(ex=>Number.isFinite(ex?.[k])));
    if(!mine.length) return out;
    const have=new Set(ctrl.metricKeys); const add=mine.filter(k=>!have.has(k)); ctrl.metricKeys=[...ctrl.metricKeys,...add];
    for(const k of mine) if(snap.filters[k]&&!s.filters[k]) s.filters[k]=snap.filters[k];
    if(snap.axes.some(k=>mine.includes(k))) s.axes=snap.axes.filter(k=>ctrl.metricKeys.includes(k)).slice(0,2);
    const opt=(sel,k)=>{ if(sel&&![...sel.options].some(o=>o.value===k)) sel.append(new Option(label(k),k)); };
    const fv=document.getElementById('filterVariable'), cb=document.getElementById('colorBy');
    for(const k of mine){ opt(fv,k); opt(cb,k); }
    if(mine.includes(snap.color)&&cb){ s.color=snap.color; cb.value=snap.color; }
    ctrl.tabs();
    return out;
  };
  // a catalogue reload (import, clear) drops ctrl.extra: bring the chosen columns back
  const cat0=ctrl.catalog.bind(ctrl); ctrl.catalog=async(...a)=>{ const out=await cat0(...a); if(loaded&&cols().length){ try{ await fetchValues(); }catch(e){ console.error('[columns]',e); } } return out; };
  const after0=ctrl.afterImport143; ctrl.afterImport143=async rep=>{ await after0?.(rep); if(loaded){ await loadDefs().catch(()=>{}); } if(!pop.hidden) paintPop(); };
  ctrl.columns143={refresh,defs:()=>defs,cols};
  // ---- popover
  const save=()=>{ ctrl.changed(); };
  const move=(i,dlt)=>{ const a=cols(), j=i+dlt; if(j<0||j>=a.length) return; [a[i],a[j]]=[a[j],a[i]]; save(); paintPop(); ctrl.renderList(); };
  function paintPop(){
    pop.replaceChildren(); const used=new Set(cols().map(c=>c.id+'\u0000'+(c.origin||'')));
    pop.append(el('div',{className:'cp-head'},el('b',{textContent:'Columns'}),el('button',{type:'button',className:'cp-close',textContent:'Close',onclick:()=>toggle(false)})));
    const sel=el('div',{className:'cp-selected'}); sel.append(el('h4',{textContent:`Selected (${cols().filter(c=>c.list).length} of ${MAX_LIST} shown in the list)`}));
    if(!cols().length) sel.append(el('p',{className:'cp-empty',textContent:'No metric columns yet. Add one below; it is then available in graphs and filters, and can be shown in the list.'}));
    cols().forEach((c,i)=>{
      const d=defs.byId[c.id]; const r=el('div',{className:'cp-row'});
      const lab=el('span',{className:'cp-name',textContent:nameOf(c,defs)}); lab.title=(d?.description||'')+(d?.unit?` [${d.unit}]`:'');
      const badge=el('span',{className:'origin-badge143',textContent:c.origin||'—'});
      const lc=el('label',{className:'inline'}); const cb=el('input',{type:'checkbox',checked:!!c.list}); lc.append(cb,' List');
      cb.onchange=()=>{ if(cb.checked&&cols().filter(x=>x.list).length>=MAX_LIST){ cb.checked=false; notify.warning(`At most ${MAX_LIST} columns are shown in the list; the others stay available in graphs and filters.`,{key:'cols-max'}); return; } c.list=cb.checked; save(); paintPop(); ctrl.renderList(); };
      const col=el('select',{ariaLabel:`Color ${nameOf(c,defs)}`,title:d?.direction==='none'?'This metric has no better / worse direction: no colour':'Colour follows the metric direction'}); col.append(new Option('Color: auto','auto'),new Option('Color: off','off')); col.value=c.color==='off'?'off':'auto'; col.disabled=!d||d.direction==='none';
      col.onchange=()=>{ c.color=col.value; save(); ctrl.renderList(); };
      const up=el('button',{type:'button',textContent:'Up',disabled:i===0,onclick:()=>move(i,-1)}); up.setAttribute('aria-label',`Move ${nameOf(c,defs)} up`);
      const dn=el('button',{type:'button',textContent:'Down',disabled:i===cols().length-1,onclick:()=>move(i,1)}); dn.setAttribute('aria-label',`Move ${nameOf(c,defs)} down`);
      const rm=el('button',{type:'button',textContent:'Remove',onclick:async()=>{ cols().splice(i,1); save(); await refresh(); }}); rm.setAttribute('aria-label',`Remove ${nameOf(c,defs)}`);
      r.append(lab,badge,lc,col,up,dn,rm); sel.append(r);
    });
    pop.append(sel);
    const av=el('div',{className:'cp-available'}); av.append(el('h4',{textContent:'Available (by origin)'}));
    const groups=new Map(); for(const e of entries()) if(!used.has(e.id+'\u0000'+e.origin)){ const a=groups.get(e.origin)||[]; a.push(e); groups.set(e.origin,a); }
    if(!groups.size) av.append(el('p',{className:'cp-empty',textContent:loaded?'All metrics with data are already selected.':'Loading metric list...'}));
    for(const [origin,list] of groups){
      const g=el('div',{className:'cp-group'}); g.append(el('h5',{textContent:origin==='somato'?'somato (from SomaTO analyses)':origin}));
      for(const e of list){ const d=defs.byId[e.id]; const b=el('button',{type:'button',className:'cp-add',textContent:`+ ${nameOf(e,defs)}`,title:`${d.description||''}${d.unit?' ['+d.unit+']':''} · ${d.designs} designs`}); b.onclick=async()=>{ cols().push({id:e.id,origin:e.origin,color:'auto',list:cols().filter(x=>x.list).length<MAX_LIST}); save(); setLabel(keyOf(e,defs),nameOf(e,defs)); b.disabled=true; await refresh(); }; g.append(b); }
      av.append(g);
    }
    pop.append(av);
  }
  function toggle(open){ pop.hidden=!open; btn.setAttribute('aria-expanded',String(open)); if(open){ paintPop(); pop.querySelector('button,input,select')?.focus(); pop.scrollIntoView?.({block:'nearest'}); } else btn.focus(); }
  btn.onclick=notify.guard(async()=>{ if(!loaded){ await loadDefs(); } toggle(pop.hidden); });
  pop.addEventListener('keydown',e=>{ if(e.key==='Escape'){ e.stopPropagation(); toggle(false); } });
  // initial: restore saved columns
  if(cols().length){
    try{
      await refresh();      // init() already dropped saved axes that name a column (its keys did not exist yet): put them back
      const ok=k=>ctrl.metricKeys.includes(k);
      if(pre.axes?.some(k=>!s.axes.includes(k)&&ok(k))||pre.right?.some(k=>!(s.structureAxesRight133||[]).includes(k)&&ok(k))){
        s.axes=pre.axes.filter(ok).slice(0,2); s.structureAxesRight133=(pre.right||[]).filter(k=>ok(k)&&!s.axes.includes(k)).slice(0,2); ctrl.tabs(); ctrl.refreshPlot();
      }
    }catch(e){ console.error('[columns] restore failed',e); }
  }
}
