// Send to ShowGN (3Add, design 03 3.12): an analysis value computed in SomaTO becomes a metric of a ShowGN design (origin 'somato').
// Uses the stage C API: POST /api/feedback/preview (writes nothing) then /api/feedback/commit (confirm + the preview's payload_hash).
// Safety rules enforced here: Confirm is disabled until a preview succeeded, any input change invalidates the preview, the target Design is chosen by the
// person (never matched by sequence similarity), and a System that is not linked to the Design needs an explicit confirmation of the correspondence.
import {designs,feedback} from '../core/api.js';
import {notify} from '../core/notify.js';
import * as dialogs from '../core/dialogs.js';
import {analysisRows,numericKeys} from './color.js';
import {describe as describeWindow,windowsOf} from './window.js';

const make=(tag,props={},...kids)=>{ const e=Object.assign(document.createElement(tag),props); e.append(...kids); return e; };
const AGGS=[['mean','mean',true],['median','median'],['min','min'],['max','max'],['std','std'],['first','first'],['last','last']];
const HIDDEN_KEYS=new Set(['time','time_ps','frame','resindex','atoms','residues','protein_residues']);
const fmt=v=>Number.isFinite(Number(v))?String(+Number(v).toPrecision(7)):String(v??'');

export function installFeedback(ctrl){
  const root=ctrl.root,flow=root.querySelector('.soma-workflow141'); if(!flow||root.querySelector('#feedbackBlock')) return;
  const block=make('section',{className:'flow-block132 soma-feedback'}); block.dataset.flow132='feedback';
  const d=make('details',{id:'feedbackBlock',className:'feedback-block'}),sum=make('summary',{textContent:'Send to ShowGN'}); d.append(sum);
  block.append(d); flow.append(block);
  const el={};
  const row=(label,node)=>make(node instanceof HTMLSelectElement||node instanceof HTMLInputElement||node instanceof HTMLOutputElement?'label':'div',{className:'fb-row'},make('span',{className:'fb-label',textContent:label}),node);
  const sel=id=>{ const s=make('select',{id}); el[id]=s; return s; };
  const num=id=>{ const i=make('input',{id,type:'number',step:'any'}); el[id]=i; return i; };
  el.note=make('p',{className:'fb-note',textContent:'Adds a value computed from the analysis on screen to a ShowGN design as a new metric (origin: somato). The design\'s existing scores are not changed.'});
  el.analysis=make('output',{id:'fbAnalysis',className:'fb-analysis'});
  const agg=make('div',{id:'fbAgg',className:'fb-aggs'}); agg.setAttribute('role','group'); agg.setAttribute('aria-label','Aggregation');
  for(const [v,l,on] of AGGS) agg.append(make('label',{className:'fb-agg'},Object.assign(make('input',{type:'checkbox',value:v,checked:!!on})),' '+l));
  const win=make('span',{className:'fb-two'},num('fbT0'),num('fbT1')); el.fbT0.placeholder='start'; el.fbT1.placeholder='end';
  el.target=make('input',{id:'fbTarget',type:'text',placeholder:'Design name or id',autocomplete:'off'}); el.target.setAttribute('list','fbTargets');
  el.targets=make('datalist',{id:'fbTargets'}); el.resolved=make('small',{id:'fbResolved',className:'fb-resolved'});
  el.link=make('input',{id:'fbLink',type:'checkbox'}); el.linkRow=make('label',{className:'fb-link',hidden:true},el.link,' I confirm that this Design is the structure this System was run from');
  el.title=make('input',{id:'fbTitle',type:'text',maxLength:120,placeholder:'optional label'});
  el.preview=make('button',{id:'fbPreview',type:'button',textContent:'Preview'}); el.commit=make('button',{id:'fbCommit',type:'button',className:'primary',textContent:'Confirm and save…',disabled:true});
  el.result=make('div',{id:'fbResult',className:'fb-result'}); el.result.setAttribute('role','status'); el.result.setAttribute('aria-live','polite');
  d.append(el.note,row('Analysis',el.analysis),row('Source System',sel('fbSystem')),row('Chain',sel('fbChain')),row('Metric',sel('fbMetric')),row('Aggregation',agg),
    row('Window (ps)',win),row('Target design',make('span',{className:'fb-target'},el.target,el.targets)),el.resolved,el.linkRow,row('Label',el.title),
    make('div',{className:'row fb-actions'},el.preview,el.commit),el.result);

  let previewed=null,designMap=new Map(),loaded=false;
  const result=()=>ctrl.currentAnalysis;
  const strideOf=(run)=>run.stride??windowsOf(result()).find(w=>w.system===run.system_id)?.stride??'–';
  const refOf=run=>run.reference||(result()?.kind==='rmsd'?'frame 0 (default)':'not recorded');
  const sysRows=()=>analysisRows(result(),ctrl.systems).filter(r=>!r.system||r.system===el.fbSystem.value);
  const selectedAggs=()=>[...agg.querySelectorAll('input:checked')].map(i=>i.value);
  const invalidate=()=>{ previewed=null; el.commit.disabled=true; };
  function refresh(){
    const r=result(),has=!!r&&ctrl.systems.length>0;
    el.analysis.textContent=r?(r.analysis_title||r.kind||r.mode||'Analysis'):'No analysis on screen: compute or open a result first.';
    for(const n of [el.fbSystem,el.fbChain,el.fbMetric,el.fbT0,el.fbT1,el.target,el.preview,el.title,...agg.querySelectorAll('input')]) n.disabled=!has;
    const keepSys=el.fbSystem.value;
    el.fbSystem.replaceChildren(...ctrl.systems.map(s=>make('option',{value:s.id,textContent:s.name})));
    el.fbSystem.value=ctrl.systems.some(s=>s.id===keepSys)?keepSys:(ctrl.systems.some(s=>s.id===ctrl.s.focus)?ctrl.s.focus:(ctrl.systems[0]?.id||''));
    const chains=new Set(); for(const x of ctrl.sequenceData?.get(el.fbSystem.value)?.meta?.residue_table||[]) if(x.protein&&x.chain) chains.add(x.chain);
    const keepChain=el.fbChain.value; el.fbChain.replaceChildren(make('option',{value:'',textContent:'whole System'}),...[...chains].map(c=>make('option',{value:c,textContent:'chain '+c}))); el.fbChain.value=chains.has(keepChain)?keepChain:'';
    const keepMetric=el.fbMetric.value,keys=has?numericKeys(sysRows()).filter(k=>!HIDDEN_KEYS.has(k)):[];
    el.fbMetric.replaceChildren(...keys.map(k=>make('option',{value:k,textContent:k})));
    if(keys.includes(keepMetric)) el.fbMetric.value=keepMetric;
    const w=describeWindow(r,ctrl.systems); el.fbT0.title=el.fbT1.title=w.lines.join('\n');
    invalidate();
  }
  async function loadDesigns(search=''){
    try{
      const q=search.split(' · ')[0].trim();                      // the visible label is "name · id8": search by the name part only
      const r=await designs.list({limit:200,...(q?{search:q}:{})});
      el.targets.replaceChildren(...(r.items||[]).map(x=>{ const label=`${x.name} · ${String(x.id).slice(0,8)}`; designMap.set(label,x); return make('option',{value:label}); }));
      for(const x of r.items||[]) designMap.set(x.id,x);       // earlier answers stay resolvable
      loaded=true;
    }catch(e){ if(e?.name!=='AbortError') el.resolved.textContent='The design list could not be loaded: '+(e?.message||e); }
  }
  function resolveTarget(){
    const t=el.target.value.trim(); if(!t) return null;
    if(designMap.has(t)) return designMap.get(t);
    const byName=[...designMap.values()].filter((x,i,a)=>x.name===t&&a.findIndex(y=>y.id===x.id)===i);
    if(byName.length===1) return byName[0];
    if(byName.length>1) throw new Error(`${byName.length} designs are called "${t}": pick one from the list so that its id is used.`);
    throw new Error('Choose a design from the list (name or id).');
  }
  const body=(target,linkConfirm)=>{
    const t0=el.fbT0.value.trim(),t1=el.fbT1.value.trim(),aggs=selectedAggs();
    if(!el.fbMetric.value) throw new Error('Choose a metric.'); if(!aggs.length) throw new Error('Choose at least one aggregation.');
    if((t0===''||t1==='')&&(t0!==''||t1!=='')) throw new Error('Enter both ends of the window, or none.');
    return {analysis_id:result().id,system_id:el.fbSystem.value,design_id:target.id,chain:el.fbChain.value,title:el.title.value.trim(),
      outputs:[{key:el.fbMetric.value,agg:aggs}],...(t0!==''?{window_ps:[Number(t0),Number(t1)]}:{}),link_confirm:!!linkConfirm};
  };
  function showPreview(p,target){
    el.result.replaceChildren(); el.linkRow.hidden=p.link_state==='linked';
    if(!p.ok){
      el.result.append(make('p',{className:'fb-warn',textContent:(p.warnings||[]).join(' ')||'Preview failed.'}));
      if(p.suggestions?.length){ el.result.append(make('p',{textContent:'Designs with an identical sequence (a suggestion only, not proof of the same structure):'}));
        for(const s of p.suggestions) el.result.append(make('button',{type:'button',className:'fb-suggest',textContent:`${s.name} · ${String(s.design_id).slice(0,8)}`,onclick:()=>{ el.target.value=`${s.name} · ${String(s.design_id).slice(0,8)}`; designMap.set(el.target.value,{id:s.design_id,name:s.name}); designMap.set(s.design_id,{id:s.design_id,name:s.name}); invalidate(); el.result.textContent=''; }})); }
      return;
    }
    const run=p.run||{};
    el.result.append(make('div',{className:'fb-run'},`Design ${target.name} · System ${ctrl.systems.find(s=>s.id===run.system_id)?.name||run.system_id} · window ${fmt(run.window_start_ps)}–${fmt(run.window_end_ps)} ps · ${run.n_frames} frames · stride ${strideOf(run)} · selection "${run.selection||'–'}" · reference ${refOf(run)}`));
    const t=make('table',{className:'fb-table'}); const h=t.createTHead().insertRow(); for(const x of ['Metric','Aggregation','Value','Unit','Replaces']) h.append(make('th',{textContent:x}));
    const tb=t.createTBody(); for(const r of p.rows){ const tr=tb.insertRow(); tr.insertCell().textContent=r.metric_id; tr.insertCell().textContent=r.agg; tr.insertCell().textContent=fmt(r.value); tr.insertCell().textContent=r.unit||''; tr.insertCell().textContent=r.replaces==null?'–':fmt(r.replaces); }
    el.result.append(t);
    for(const w of p.warnings||[]) el.result.append(make('p',{className:'fb-warn',textContent:w}));
  }
  el.preview.addEventListener('click',notify.guard(async()=>{
    const target=resolveTarget(); if(!target) throw new Error('Choose the target design.');
    const b=body(target,el.link.checked),p=await feedback.preview(b);
    showPreview(p,target);
    if(p.ok){ previewed={body:b,preview:p,target}; el.commit.disabled=false; } else invalidate();
  }),{signal:ctrl.signal});
  el.commit.addEventListener('click',notify.guard(async()=>{
    if(!previewed) return; const {body:b,preview:p,target}=previewed,run=p.run||{};
    const node=make('div',{className:'fb-confirm'});
    const dl=make('dl'); for(const [k,v] of [['Design',`${target.name} (${target.id})`],['System',ctrl.systems.find(s=>s.id===b.system_id)?.name||b.system_id],['Analysis',el.analysis.textContent],
      ['Window',`${fmt(run.window_start_ps)}–${fmt(run.window_end_ps)} ps, ${run.n_frames} frames, stride ${strideOf(run)}`],['Selection',run.selection||'–'],['Reference',refOf(run)],['Chain',b.chain||'whole System'],
      ['Origin','somato (existing scores are not changed)']]) dl.append(make('dt',{textContent:k}),make('dd',{textContent:v}));
    const t=make('ul',{className:'fb-rows'}); for(const r of p.rows) t.append(make('li',{textContent:`${r.metric_id} = ${fmt(r.value)} ${r.unit||''}${r.replaces!=null?` (replaces ${fmt(r.replaces)})`:''}`}));
    const no=make('button',{type:'button',textContent:'Cancel'}),yes=make('button',{type:'button',className:'primary',textContent:'Save to ShowGN'}); no.dataset.autofocus='';
    const acts=make('div',{className:'row dlg-actions'},no,yes); node.append(dl,t,...(p.warnings||[]).map(w=>make('p',{className:'fb-warn',textContent:w})),acts);
    dialogs.open('Send to ShowGN',node);
    no.onclick=()=>dialogs.close();
    yes.onclick=notify.guard(async()=>{
      yes.disabled=true;
      try{ await feedback.commit({...b,confirm:true,expect_hash:p.payload_hash}); }finally{ yes.disabled=false; }
      dialogs.close(); notify.success(`Added ${p.rows.length} metric${p.rows.length===1?'':'s'} to ${target.name} (origin: somato). Existing scores are unchanged.`);
      el.result.textContent='Saved.'; invalidate();
    });
  }),{signal:ctrl.signal});
  const change=()=>{ invalidate(); };
  for(const n of [el.fbSystem,el.fbChain,el.fbMetric,el.fbT0,el.fbT1,el.title,el.link,agg]) n.addEventListener('change',change,{signal:ctrl.signal});
  el.fbSystem.addEventListener('change',refresh,{signal:ctrl.signal});
  let timer=null; el.target.addEventListener('input',()=>{ invalidate(); el.resolved.textContent=''; clearTimeout(timer); timer=setTimeout(()=>{ loadDesigns(el.target.value.trim()).then(()=>{ try{ const x=resolveTarget(); if(x) el.resolved.textContent=`→ ${x.name} (${x.id})`; }catch{} }); },250); },{signal:ctrl.signal});
  d.addEventListener('toggle',()=>{ if(d.open&&!loaded) loadDesigns(); },{signal:ctrl.signal});
  const wrap=name=>{ const base=ctrl[name]?.bind(ctrl); if(base) ctrl[name]=(...a)=>{ const r=base(...a); if(r&&typeof r.then==='function') return r.then(v=>{ refresh(); return v; }); refresh(); return r; }; };
  wrap('showAnalysis'); wrap('renderCards');
  ctrl.feedbackApi={refresh,preview:()=>el.preview.click(),el};
  refresh();
}
