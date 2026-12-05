// E5 / design 03 A-4.2: the Analysis view plots at most 4,000 points and lists at most 500 rows.  The cap was already named in a small line; this makes
// it explicit (what is cut, how to get everything) and offers the complete table as CSV.  Observes the existing count line; the view itself is untouched.
import {notify} from '../core/notify.js';
import {download} from '../common.js';
const csvCell=v=>{ if(v==null) return ''; let s=String(v); if(/^[=+\-@\t\r]/.test(s)&&!/^-?\d+(\.\d+)?(e-?\d+)?$/i.test(s)) s="'"+s; return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; };
export function installAnalysisCount(ctrl){
  const view=document.getElementById('analysisView141'), count=document.getElementById('analysisCount141'); if(!view||!count||view.querySelector('#analysisExportAll143')) return;
  const btn=Object.assign(document.createElement('button'),{type:'button',id:'analysisExportAll143',textContent:'Download all rows (CSV)',title:'Every row in the selected scope with all numeric variables, not only the first 4,000 / 500'});
  count.after(btn);
  const rowsOf=()=>{ const all=ctrl.values?.()||[], scope=document.getElementById('analysisRows141')?.value||'filtered';
    if(scope==='filtered'){ const ids=new Set(ctrl.filtered.map(r=>r.id)); return all.filter(r=>ids.has(r.id)); }
    if(scope==='picked') return all.filter(r=>ctrl.selected.has(r.id)); return all; };
  btn.onclick=notify.guard(async()=>{
    const rows=rowsOf(); if(!rows.length){ notify.info('Nothing to export in this scope.',{key:'ax-empty'}); return; }
    const keys=['id','name',...new Set(rows.flatMap(r=>Object.keys(r).filter(k=>typeof r[k]==='number'&&!/^system_index/i.test(k))))];
    const out=[keys.join(',')]; for(const r of rows) out.push(keys.map(k=>csvCell(typeof r[k]==='number'&&!Number.isFinite(r[k])?'':r[k])).join(','));
    download(new Blob(['﻿'+out.join('\n')],{type:'text/csv;charset=utf-8'}),`analysis_view_${rows.length}_rows.csv`);
    notify.success(`${rows.length.toLocaleString()} rows exported`,{key:'ax-csv'});
  });
  let busy=false;
  const fix=()=>{ if(busy) return; const m=/^([\d,]+) records · (\d+) numeric variables · plot: first ([\d,]+), table: first ([\d,]+)$/.exec(count.textContent); if(!m) return;
    const total=+m[1].replace(/,/g,''), plot=+m[3].replace(/,/g,''), table=+m[4].replace(/,/g,'');
    const cut=[]; if(total>plot) cut.push(`graph shows the first ${plot.toLocaleString()} of ${total.toLocaleString()} points`); if(total>table) cut.push(`table shows the first ${table.toLocaleString()} of ${total.toLocaleString()} rows`);
    busy=true; count.textContent=`${m[1]} records · ${m[2]} numeric variables`+(cut.length?` · Display is limited: ${cut.join('; ')}. Nothing is deleted; download all rows with the button.`:' · All rows are shown.'); count.classList.toggle('is-limited143',cut.length>0); busy=false; };
  new MutationObserver(fix).observe(count,{childList:true,characterData:true,subtree:true}); fix();
}
