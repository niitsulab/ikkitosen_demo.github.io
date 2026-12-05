// E5 / design 03 6.3: the import result report (what was read, what was skipped and why).  Built from POST /api/import/run's report
// (ImportReport.to_dict).  Every server string is placed with textContent; nothing is parsed as HTML.
import {notify} from '../core/notify.js';
import {api} from '../core/api.js';
import {download} from '../common.js';
export const REASON_TEXT={
  id_unmatched:'No rule matched the file name',required_missing:'A required sidecar file is missing',metric_missing:'A declared metric was not found',
  metric_nonnumeric:'A metric value is not a finite number',metric_nonfinite:'A metric value is NaN or infinite',skipped_nonscalar:'Non-scalar fields were not imported as metrics',
  duplicate_format:'Superseded by another format of the same design',duplicate_in_run:'The same design appeared twice in this import',detect_failed:'An adapter failed during detection',
  no_adapter:'No adapter recognised this input',read_failed:'A file could not be read',blocked_extension:'Binary model files are never loaded automatically',
  unmatched_tables:'A table row did not match any design',adapter_unverified:'The adapter has not been checked against real output of the tool',
  structure_unreadable:'A structure file could not be parsed',json_too_large:'A JSON file is larger than the size limit',table_row_limit:'A table was cut at the row limit'
};
const el=(tag,props={},...kids)=>{ const e=Object.assign(document.createElement(tag),props); e.append(...kids); return e; };
const N=n=>Number(n||0).toLocaleString();
/** group skipped + non-info warnings by code: [{code,count,severity,why,examples:[text]}] */
export function reasons(report){
  const by=new Map();
  for(const it of [...(report.skipped||[]),...(report.warnings||[]).filter(w=>w.severity!=='info')]){
    const g=by.get(it.code)||{code:it.code,count:0,severity:it.severity,why:REASON_TEXT[it.code]||it.message,examples:[]};
    g.count++; if(g.examples.length<3) g.examples.push(it.path?`${it.path}: ${it.message}`:it.message); by.set(it.code,g);
  }
  return [...by.values()].sort((a,b)=>b.count-a.count);
}
export function legacyShim(report){
  const imported=report.legacy?.imported ?? (report.created+report.unchanged+(report.revised?.length||0));
  return {imported,errors:report.legacy?.errors||[],models:(report.ids||[]).map(id=>({id})),adapter:(report.adapters_used||[]).map(a=>a.id).join(','),population:report.population_id,import_warnings120:[]};
}
export function renderImportReport(host,report,{notifyUser=true}={}){
  let box=host.querySelector('#importReport'); if(!box){ box=el('details',{id:'importReport',className:'import-report143'}); box.open=true; }
  box.replaceChildren(); box.dataset.status=report.status;
  const names=(report.adapters_used||[]).map(a=>a.name||a.id).join(' + ')||'(none)';
  const sum=el('summary',{textContent:`Last import: ${names} · population "${report.population_id||''}"`}); box.append(sum);
  const dl=el('dl',{className:'ir-facts'}); const row=(k,v,cls='')=>{ dl.append(el('dt',{textContent:k}),el('dd',{textContent:v,className:cls})); };
  const forms=Object.entries(report.by_form||{}).map(([k,n])=>`${k} ${N(n)}`).join(' · ');
  row('Status',report.status==='failed'?`Failed: ${report.failure}`:report.status==='partial'?'Finished with errors':'Finished',report.status==='done'?'':'ir-warn');
  row('Imported',`${N(report.created)} new · ${N(report.unchanged)} unchanged · ${N((report.revised||[]).length)} revised`+(forms?` (${forms})`:''));
  const rs=reasons(report), skippedFiles=(report.skipped||[]).length;
  row('Skipped',skippedFiles?`${N(skippedFiles)} file${skippedFiles===1?'':'s'}`:'none',skippedFiles?'ir-warn':'');
  row('Files',`${N(report.files_scanned)} scanned · ${N(report.files_claimed)} used`+(report.files_unclaimed?` · ${N(report.files_unclaimed)} not used`:''));
  row('Ambiguous',(report.ambiguities||[]).length?report.ambiguities.map(a=>`${(a.adapters||[]).join(' / ')} (${a.confidence})`).join('; '):'none');
  box.append(dl);
  if(rs.length){
    const ul=el('ul',{className:'ir-reasons'});
    for(const g of rs){
      const li=el('li'); li.append(el('code',{textContent:g.code}),el('span',{className:'ir-n',textContent:` ×${N(g.count)} `}),el('span',{className:'ir-why',textContent:g.why}));
      const d=el('details'); d.append(el('summary',{textContent:`examples (${g.examples.length})`})); const u=el('ul'); for(const e of g.examples) u.append(el('li',{textContent:e})); d.append(u); li.append(d); ul.append(li);
    }
    box.append(ul);
  }
  if(report.unclaimed_by_ext&&Object.keys(report.unclaimed_by_ext).length){
    const d=el('details'); d.append(el('summary',{textContent:'files not used, by extension'}),el('p',{className:'ir-ext',textContent:Object.entries(report.unclaimed_by_ext).map(([k,n])=>`${k||'(none)'}: ${N(n)}`).join(' · ')})); box.append(d);
  }
  if((report.scale_decisions||[]).length){
    const d=el('details'); d.append(el('summary',{textContent:`scale decisions (${report.scale_decisions.length})`})); const u=el('ul');
    for(const s of report.scale_decisions) u.append(el('li',{textContent:`${s.metric} (${s.adapter}): ${s.decided} — ${s.why}`}));
    d.append(u); box.append(d);
  }
  const infos=(report.warnings||[]).filter(w=>w.severity==='info');
  if(infos.length){ const d=el('details'); d.append(el('summary',{textContent:`notes (${infos.length})`})); const u=el('ul'); for(const w of infos) u.append(el('li',{textContent:w.message})); d.append(u); box.append(d); }
  const acts=el('div',{className:'row ir-actions'});
  const copy=el('button',{type:'button',textContent:'Copy'}); copy.onclick=notify.guard(async()=>{ await navigator.clipboard.writeText(JSON.stringify(report,null,2)); notify.success('Import report copied',{key:'ir-copy'}); });
  const json=el('button',{type:'button',textContent:'Download JSON'}); json.onclick=()=>download(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),`import_report_${report.run_id}.json`);
  const csv=el('button',{type:'button',id:'importReportCsv143',textContent:'Download report.csv',title:'Every skipped file and warning with its reason'});
  csv.onclick=notify.guard(async()=>{ const r=await api(`/api/import/runs/${encodeURIComponent(report.run_id)}/report.csv`,undefined,{raw:true}); download(await r.blob(),`import_${report.run_id}_report.csv`); });
  acts.append(copy,json,csv); box.append(acts);
  if(!box.parentNode) host.append(box);
  if(notifyUser){
    const msg=`${N(report.created+report.unchanged+(report.revised||[]).length)} designs read`+(skippedFiles?`, ${N(skippedFiles)} files skipped`:'');
    notify[report.status==='done'&&!skippedFiles?'success':'warning'](msg,{key:'import-done',action:{label:'Details',run:()=>{ box.open=true; box.scrollIntoView({block:'nearest'}); }}});
  }
  return box;
}
