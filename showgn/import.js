// E5 / design 03 6.2 + 6.4: the import dialog on the NEW API (/api/adapters, /api/import/preview, /api/import/run).
// Shows detected tools with confidence (number + bar, not colour only), the verified class, ambiguity and unverified warnings, a manual adapter
// choice (re-preview with the adapter forced) and the import options.  The old /api/import120/* path stays in import121.js as a fallback (removed after E7).
import {api} from '../core/api.js';
import {notify} from '../core/notify.js';
import * as dialogs from '../core/dialogs.js';
import {$,status} from '../common.js';
import {renderImportReport,legacyShim} from './import_report.js';
const el=(tag,props={},...kids)=>{ const e=Object.assign(document.createElement(tag),props); e.append(...kids); return e; };
export const FORM_LABEL={structure:'structure + scores',ensemble:'ensemble',sequence:'sequences only',table:'metrics table',embedding:'embeddings'};
export const VERIFIED_TEXT={real:'checked against real output of the tool','public-spec':'built from public documentation, not checked against real output',unverified:'not checked against real output'};
const SAMPLES=[['merge','Merged design (recommended)'],['top','Top-level model only'],['all','All structure files']];
const pct=c=>Math.round(c*100)/100;
let adapterCache=null;
export async function loadAdapters(force=false){ if(!adapterCache||force) adapterCache=await api('/api/adapters'); return adapterCache; }

/** Pure DOM builder (also used by the tests with a synthetic preview).  Returns {node,choice(),read(),update(preview),onChoice(fn),setBusy}. */
export function buildReview({preview,adapters,options={},name=''}){
  const root=el('div',{className:'import-dlg143'});
  const list=adapters?.adapters||[];
  const byId=Object.fromEntries(list.map(a=>[a.id,a]));
  const formOf=id=>byId[id]?.form;
  const head=el('div',{className:'import-head143'}); const src=el('p',{className:'ih-src'}); head.append(el('small',{textContent:'SHOWGN / SMART IMPORT'}),src);
  const detBox=el('fieldset',{className:'det-box143'}); const legend=el('legend',{textContent:'Detected (by confidence)'}); detBox.append(legend);
  const detList=el('div',{className:'det-list143'}); detBox.append(detList);
  const warn=el('div',{className:'import-warn143',role:'status'}); warn.setAttribute('aria-live','polite');
  const adapterLabel=el('label',{className:'ia-adapter'}); adapterLabel.append('Adapter ');
  const sel=el('select',{id:'importAdapter143'}); adapterLabel.append(sel);
  const info=el('p',{className:'ia-info',role:'status'});
  const grid=el('div',{className:'import-grid143'});
  const field=(lab,input,optional=false)=>{ const l=el('label',{className:optional?'optional143':''}); const f=el('span',{className:'f-label',textContent:lab}); if(optional) f.append(el('span',{className:'opt143',textContent:'(optional)'})); l.append(f,input); return l; };
  const base=p=>String(p||'').replace(/[\\/]+$/,'').split(/[\\/]/).pop();
  const pop=el('input',{id:'importPopulation143',value:options.population||name||base(preview?.source)});
  const role=el('select',{id:'importRole143'}); role.append(new Option('Query / designed sequences','query'),new Option('Reference / known or natural sequences','reference')); role.value=options.role==='reference'?'reference':'query';
  const st=el('input',{id:'importState143',value:options.state||'',placeholder:'State A / State B'}), gen=el('input',{id:'importGeneration143',value:options.generation||'',placeholder:'0 / 1 / MD-redesign'});
  const smp=el('select',{id:'importSamples143'}); for(const [v,t] of SAMPLES) smp.append(new Option(t,v)); smp.value=['merge','top','all'].includes(options.samples)?options.samples:'merge';
  const smpLab=field('AF3 records',smp); smpLab.classList.add('af3-only');
  const stateGen=el('div',{className:'state-gen143'}); stateGen.append(field('State',st,true),field('Generation',gen,true));
  grid.append(field('Population',pop),field('Population role',role),smpLab,stateGen);
  const forms=el('div',{className:'row ia-forms'});
  const cbS=el('input',{type:'checkbox',id:'importStructures143',checked:options.structures!==false}), cbQ=el('input',{type:'checkbox',id:'importSequences143',checked:options.sequences!==false});
  const lS=el('label',{className:'inline'}); lS.append(cbS,' Structures'); const lQ=el('label',{className:'inline'}); lQ.append(cbQ,' Sequences / sequence tables'); forms.append(lS,lQ);
  const inv=el('details',{className:'ia-inventory'}); inv.append(el('summary',{textContent:'Table columns and file inventory'})); const pre=el('pre'); inv.append(pre);
  const notice=el('p',{className:'notice143',textContent:'No inference models are run. Pickle / Torch files are not deserialized automatically. Source files are not modified; original metric names are kept.'});
  root.append(head,detBox,warn,adapterLabel,info,grid,forms,inv,notice);
  let current=preview, choice='auto'; const listeners=[];
  const adoptedIds=()=>(current.adapters_used||[]).map(a=>a.id);
  function fillSelect(){
    const detected=(current.detections||[]).filter(d=>d.confidence>0), detIds=new Set(detected.map(d=>d.tool));
    sel.replaceChildren();
    const autoNames=adoptedIds().map(id=>byId[id]?.name||id).join(' + ');
    sel.append(new Option(autoNames?`Auto: ${autoNames}`:'Auto (nothing recognised)','auto'));
    const group=(label,items)=>{ if(!items.length) return; const g=el('optgroup',{label}); for(const o of items) g.append(o); sel.append(g); };
    const opt=(a,extra='')=>{ const o=new Option(`${a.name}${extra}${a.verified&&a.verified!=='real'?` (${a.verified})`:''}`,a.id); o.title=a.source?`${a.layer||''} ${a.source}`.trim():''; return o; };
    group('Detected',detected.sort((a,b)=>b.confidence-a.confidence).map(d=>{ const o=new Option(`${d.label} (${pct(d.confidence).toFixed(2)})`,d.tool); return o; }));
    group('Built-in',list.filter(a=>a.layer==='builtin'&&!detIds.has(a.id)).map(a=>opt(a)));
    group('Yours',list.filter(a=>a.layer!=='builtin'&&!detIds.has(a.id)).map(a=>opt(a,` [${a.layer}]`)));
    const bad=[...(adapters?.errors||[]).map(e=>typeof e==='string'?e:(e.message||e.error||JSON.stringify(e))),...(adapters?.untrusted_python||[]).map(e=>`${typeof e==='string'?e:(e.id||e.path||JSON.stringify(e))}: Python adapter not trusted (run: ikkitosen adapter trust FILE)`)];
    if(bad.length){ const g=el('optgroup',{label:'Unavailable'}); for(const b of bad){ const o=new Option(String(b).slice(0,120),'__bad'); o.disabled=true; o.title=String(b); g.append(o); } sel.append(g); }
    sel.value=choice;
  }
  function paintDetections(){
    detList.replaceChildren();
    const detected=[...(current.detections||[])].filter(d=>d.confidence>0).sort((a,b)=>b.confidence-a.confidence);
    legend.textContent=detected.length?'Detected (by confidence)':'Detected';
    if(!detected.length){ detList.append(el('p',{className:'det-none',textContent:'No tool-specific signature. Choose a tool explicitly in Adapter below, or use Generic. FASTA alone does not identify its generator.'})); return; }
    const used=new Set(adoptedIds());
    detected.forEach(d=>{
      const row=el('label',{className:'det-row143'+(used.has(d.tool)?' adopted':'')});
      const r=el('input',{type:'radio',name:'importAdapterRadio143',value:d.tool}); r.checked=choice==='auto'?d.tool===adoptedIds()[0]:choice===d.tool;
      const lab=el('b',{className:'det-label',textContent:d.label});
      const bar=el('span',{className:'det-bar',role:'img'}); bar.setAttribute('aria-label',`confidence ${pct(d.confidence).toFixed(2)}`); bar.append(el('i')); bar.firstChild.style.width=`${Math.round(d.confidence*100)}%`;
      const conf=el('span',{className:'det-conf',textContent:pct(d.confidence).toFixed(2)});
      const form=el('span',{className:'det-form',textContent:FORM_LABEL[formOf(d.tool)]||formOf(d.tool)||''});
      const v=d.verified||byId[d.tool]?.verified||'unverified';
      const vb=el('span',{className:`det-verified v-${String(v).replace(/[^a-z-]/g,'')}`,textContent:v,title:VERIFIED_TEXT[v]||''});
      const ev=el('details',{className:'det-evidence'}); ev.append(el('summary',{textContent:'evidence'})); const ul=el('ul'); for(const e of d.evidence||[]) ul.append(el('li',{textContent:e})); ev.append(ul);
      ev.addEventListener('click',e=>e.stopPropagation());
      row.append(r,lab,bar,conf,form,vb,ev); detList.append(row);
      r.addEventListener('change',()=>{ if(r.checked) setChoice(d.tool,true); });
    });
  }
  function paintWarnings(){
    warn.replaceChildren();
    const add=(cls,text)=>warn.append(el('p',{className:'notice143 '+cls,textContent:text}));
    if(current.failure) add('is-error',current.failure.replace(/^[a-z_]+:\s*/,''));
    for(const a of current.ambiguities||[]){
      const names=(a.adapters||[]); add('is-warn',`${names.length} tools could claim the same files: ${names.join(' and ')} (confidence ${a.confidence}). ${names[0]} is selected${a.note?` (${a.note})`:''}. Pick another tool below to change this.`.replace(/\s+/g,' '));
    }
    for(const a of current.adapters_used||[]) if(a.verified&&a.verified!=='real') add('is-warn',`${a.name||a.id} is "${a.verified}": ${VERIFIED_TEXT[a.verified]||'not checked against real output'}. Compare the first imported designs with the tool's own output before trusting the numbers.`);
    for(const w of current.warnings||[]) if(w.code!=='adapter_unverified'&&w.severity!=='info') add('is-warn',w.message);
  }
  function paintInfo(){
    const per=current.candidates_by_adapter||{}, n=current.candidates||0;
    const txt=Object.entries(per).map(([id,c])=>`${byId[id]?.name||id}: ${c.toLocaleString()} design${c===1?'':'s'}`).join(' · ');
    info.textContent=n?`Will read ${txt||n.toLocaleString()+' designs'}.`:(choice==='auto'?'Nothing to read yet.':`${byId[choice]?.name||choice} found 0 designs in these files (a required file may be missing).`);
    info.classList.toggle('is-error',!n&&choice!=='auto');
    // AF3 records only when an AF3 adapter is in play; Import-as checkboxes follow the forms of the adapters in use
    const ids=choice==='auto'?adoptedIds():[choice]; smpLab.hidden=!ids.includes('af3');
    const fs=new Set(ids.map(formOf).filter(Boolean)); lS.hidden=!!fs.size&&![...fs].some(f=>f==='structure'||f==='ensemble'); 
    pre.textContent=JSON.stringify({tables:current.tables||[],files_scanned:current.files_scanned,unclaimed_by_ext:current.unclaimed_by_ext||{}},null,2);
  }
  function paintSrc(){
    const k=(current.detections||[]).filter(d=>d.confidence>0).length;
    src.textContent=`${name||base(current.source)||'Input'} · ${(current.files_scanned||0).toLocaleString()} files · ${k} tool${k===1?'':'s'} matched`;
  }
  function repaint(){ paintSrc(); fillSelect(); paintDetections(); paintWarnings(); paintInfo(); }
  function syncRadios(){ const first=adoptedIds()[0]; for(const r of detList.querySelectorAll('input[type=radio]')) r.checked=choice==='auto'?r.value===first:r.value===choice; }
  function setChoice(id,fromRadio=false){ choice=id; sel.value=id; if(!fromRadio) syncRadios(); for(const f of listeners) f(id); }
  sel.addEventListener('change',()=>{ if(sel.value==='__bad'){ sel.value=choice; return; } setChoice(sel.value); });
  repaint();
  return {node:root,choice:()=>choice,
    update(p){ current=p; repaint(); },
    onChoice(fn){ listeners.push(fn); },
    canImport:()=>(current.candidates>0||(current.tables||[]).length>0)&&!current.failure,
    read(){ return {adapters:choice==='auto'?undefined:[choice],options:{population:pop.value.trim(),role:role.value,state:st.value.trim(),generation:gen.value.trim(),samples:smp.value,structures:cbS.checked,sequences:cbQ.checked}}; },
    elements:{sel,pop,cbS,cbQ}};
}

/** the dialog: resolves {adapters,options} or null.  reRun(adaptersOrUndefined) -> preview */
export function reviewDialog({preview,adapters,options,name,reRun}){
  return new Promise(resolve=>{
    const rv=buildReview({preview,adapters,options,name});
    const actions=el('div',{className:'row import-actions143'}); const cancel=el('button',{type:'button',textContent:'Cancel'}), go=el('button',{type:'button',className:'primary',id:'importConfirm143',textContent:'Import population'});
    actions.append(cancel,el('span',{className:'grow'}),go); rv.node.append(actions);
    const d=dialogs.open('Recognise. Review. Import.',rv.node); d.classList.add('import-dialog143'); go.disabled=!rv.canImport();
    let done=false; const finish=v=>{ if(done) return; done=true; d.removeEventListener('close',onClose); d.classList.remove('import-dialog143'); resolve(v); if(d.open) d.close(); };
    const onClose=()=>finish(null); d.addEventListener('close',onClose);
    let seq=0;
    rv.onChoice(async id=>{                 // manual adapter: look again with it forced (the preview writes nothing)
      const my=++seq; go.disabled=true; rv.node.classList.add('busy');
      try{ const p=await reRun(id==='auto'?undefined:[id]); if(my===seq){ rv.update(p); } }
      catch(e){ notify.error('Preview failed: '+(e?.message||e),{key:'import-preview'}); }
      finally{ if(my===seq){ rv.node.classList.remove('busy'); go.disabled=!rv.canImport(); } }
    });
    cancel.onclick=()=>finish(null);
    go.onclick=()=>{ const r=rv.read(); if(!r.options.structures&&!r.options.sequences){ notify.warning('Enable Structures or Sequences.',{key:'import-forms'}); return; } finish(r); };
    (rv.node.querySelector('input[type=radio]:checked')||go).focus?.();
  });
}

const SAMPLE_MAP={merged:'merge',merge:'merge',top:'top',samples:'all',all:'all'};
export function installImport(ctrl){
  const s=ctrl.s;
  // "Output format" in Load options now lists the adapters of the registry
  loadAdapters().then(ad=>{
    const sel=$('loadTool121'); if(!sel) return; const old=s.importOptions121?.tool||'auto';
    sel.replaceChildren(new Option('Auto detect','auto'),...ad.adapters.map(a=>new Option(`${a.name}${a.verified&&a.verified!=='real'?` (${a.verified})`:''}`,a.id)));
    sel.value=[...sel.options].some(o=>o.value===old)?old:'auto'; s.importOptions121.tool=sel.value;
  }).catch(e=>console.info('[import] adapter list unavailable',e?.message));
  const optionsOf=o=>({population:o.population||'',role:o.role||'query',state:o.state||'',generation:o.generation||'',samples:SAMPLE_MAP[o.af3_samples]||'merge',structures:o.structures!==false,sequences:o.sequences!==false});
  ctrl.importFlow143=async({source,options,reference,name,signal})=>{
    const ad=await loadAdapters().catch(()=>({adapters:[]}));
    const forced=options.tool&&options.tool!=='auto'&&ad.adapters.some(a=>a.id===options.tool)?[options.tool]:undefined;
    let adapters=forced, opts=optionsOf(options);
    if(options.review!==false){
      status('Inspecting output files and sidecar metadata...');
      const prev=a=>api('/api/import/preview',{...source,options:opts,...(a?{adapters:a}:{})},{signal});
      const pv=await prev(adapters);
      if(!pv.files_scanned) throw Error('No readable output files in the selected source.');
      const picked=await reviewDialog({preview:pv,adapters:ad,options:{...opts,population:options.population||name},name,reRun:prev});
      if(!picked){ status('Import cancelled; loaded data is unchanged.'); return false; }
      adapters=picked.adapters; opts={...opts,...picked.options};
    }
    opts.population=opts.population||name||'';
    const reply=await api('/api/import/run',{...source,options:opts,...(adapters?{adapters}:{})},{signal});
    let report=null;
    await ctrl.job(reply,async rep=>{
      report=rep; const r=legacyShim(rep);
      if(!r.imported&&rep.status==='failed') throw Error(rep.failure||'Import failed');
      await ctrl.afterLoad(r,reference);ctrl.suite120?.invalidate();ctrl.sync121?.();ctrl.afterImport143?.(rep);
      api('/api/operations121',{action:'Import complete',module:'showgun',detail:`${r.imported} records / ${r.adapter} / ${opts.population}`}).catch(()=>{});
      status(`${r.imported.toLocaleString()} designs imported / ${r.adapter} / ${rep.population_id}`);
    });
    const host=document.querySelector('#dataPane121')||ctrl.root; host.querySelector('#importReport')?.remove();
    const box=renderImportReport(document.createElement('div'),report);   // built detached, then placed right under the Load options (inside the Data pane)
    (host.querySelector('.load-options121')||host.firstElementChild)?.after(box); box.scrollIntoView?.({block:'nearest'});
    return true;
  };
}
