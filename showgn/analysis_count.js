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
  // R10.2 D23: export the values of what is picked (Rect / Lasso / click), at the right granularity
  const sidOf=n=>/^[0-9a-f]{20}(_[OCU])?$/.test(n||'')?n.slice(0,20):n, condOf=n=>/_([OCU])$/.test(n||'')?RegExp.$1:'';
  const mk=(id,text,title)=>Object.assign(document.createElement('button'),{type:'button',id,textContent:text,title});
  const bM=mk('analysisExportPickedModels2','Export picked values - models (CSV)','One row per picked structure model (O/C/U kept separate) with every numeric analysis value at full precision');
  const bS=mk('analysisExportPickedSeqs2','Export picked values - sequences (CSV)','One row per picked sequence ID. Only values that are identical for all of its models are written; model-specific values are in the models export');
  btn.after(bM,bS);
  const picked=()=>{const all=ctrl.values?.()||[];return all.filter(r=>ctrl.selected.has(r.id));};
  const numKeys=rows=>[...new Set(rows.flatMap(r=>Object.keys(r).filter(k=>typeof r[k]==='number'&&!/^system_index/i.test(k))))];
  const write=(rows,keys,name,what)=>{const out=[keys.join(',')];for(const r of rows)out.push(keys.map(k=>csvCell(typeof r[k]==='number'&&!Number.isFinite(r[k])?'':r[k])).join(','));download(new Blob(['\u{feff}'+out.join('\n')],{type:'text/csv;charset=utf-8'}),name);notify.success(what,{key:'ax-picked'});};
  bM.onclick=notify.guard(async()=>{const rows=picked();if(!rows.length){notify.info('Nothing is picked (no file written). Pick models by clicking or with Rect / Lasso first.',{key:'ax-picked-empty'});return;}
    const keys=numKeys(rows),head=['model_id','sequence_id','condition','population'];
    const rr=rows.map(r=>({...r,model_id:r.id,sequence_id:sidOf(r.name||r.id),condition:condOf(r.name||r.id),population:r.population??''}));
    write(rr,[...head,...keys],'picked_models_'+rows.length+'.csv',rows.length.toLocaleString()+' picked models exported');});
  bS.onclick=notify.guard(async()=>{const rows=picked();if(!rows.length){notify.info('Nothing is picked (no file written).',{key:'ax-picked-empty'});return;}
    const by=new Map();for(const r of rows){const s=sidOf(r.name||r.id);if(!by.has(s))by.set(s,[]);by.get(s).push(r);}
    const allv=ctrl.values?.()||[],full=new Map();for(const r of allv){const s=sidOf(r.name||r.id);if(by.has(s)){if(!full.has(s))full.set(s,[]);full.get(s).push(r);}}
    const keys=numKeys(rows),use=keys.filter(k=>[...full.values()].every(g=>g.every(r=>Object.is(r[k],g[0][k])))); /* constant over ALL models of the sequence, not only the picked ones */
    const rr=[...by.entries()].map(([s,g])=>({...Object.fromEntries(use.map(k=>[k,g[0][k]])),sequence_id:s,n_models_picked:g.length,conditions:[...new Set(g.map(r=>condOf(r.name||r.id)))].join('|'),population:g[0].population??''}));
    write(rr,['sequence_id','n_models_picked','conditions','population',...use],'picked_sequences_'+rr.length+'.csv',rr.length.toLocaleString()+' picked sequences exported ('+use.length+' sequence-level values; model-specific values omitted)');});
  let busy=false;
  const fix=()=>{ if(busy) return; const m=/^([\d,]+) records · (\d+) numeric variables · plot: first ([\d,]+), table: first ([\d,]+)$/.exec(count.textContent); if(!m) return;
    const total=+m[1].replace(/,/g,''), plot=+m[3].replace(/,/g,''), table=+m[4].replace(/,/g,'');
    const cut=[]; if(total>plot) cut.push(`graph shows the first ${plot.toLocaleString()} of ${total.toLocaleString()} points`); if(total>table) cut.push(`table shows the first ${table.toLocaleString()} of ${total.toLocaleString()} rows`);
    busy=true; count.textContent=`${m[1]} records · ${m[2]} numeric variables`+(cut.length?` · Display is limited: ${cut.join('; ')}. Nothing is deleted; download all rows with the button.`:' · All rows are shown.'); count.classList.toggle('is-limited143',cut.length>0); busy=false; };
  new MutationObserver(fix).observe(count,{childList:true,characterData:true,subtree:true}); fix();
}
