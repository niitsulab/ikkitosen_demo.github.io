/* ShowGN Web overlay (AdK demo): rectangle/lasso selection on the analysis plots + FASTA/CSV export dialog.
   Works ON TOP of the unmodified IkkiTosen v2.0.2 UI through window.IKKI.controller; no v2 file is edited. */
/* error / HTTP-error collector (used by the automated audits; changes no behaviour) */
window.__adkLog={errors:[],http:[]};addEventListener('error',e=>window.__adkLog.errors.push('error: '+e.message));addEventListener('unhandledrejection',e=>window.__adkLog.errors.push('rejection: '+((e.reason&&e.reason.message)||e.reason)));
(()=>{const f=window.fetch;window.fetch=async function(...a){const r=await f.apply(this,a);if(r.status>=400)window.__adkLog.http.push(r.status+' '+String(typeof a[0]==='string'?a[0]:a[0].url).split('?')[0]);return r}})();
(()=>{'use strict';
const PLOTS=[['sequencePlot121','Sequence space'],['plot','Analysis plot'],['structurePlotRight133','Structure plot']];
const C=()=>window.IKKI&&window.IKKI.controller;
const $=(t,a={},...k)=>{const e=document.createElement(t);for(const [x,v] of Object.entries(a))x==='style'?e.style.cssText=v:x.startsWith('on')?e.addEventListener(x.slice(2),v):e.setAttribute(x,v);for(const n of k)e.append(n);return e};
const css=$('style',{},'.adk-bar{position:relative;z-index:6;display:flex;gap:3px;justify-content:flex-end;flex-wrap:wrap;margin:0 0 2px;font:11px sans-serif}.adk-max{font-size:calc(13px * var(--ui-font-scale,1));line-height:1;padding:1px 6px;min-width:26px;cursor:pointer}.adk-maximized{position:fixed!important;inset:60px 28px 28px 28px!important;z-index:70;display:flex!important;flex-direction:column;background:var(--panel,#101a28);border:1px solid var(--line,#273649);border-radius:8px;box-shadow:0 18px 60px rgba(0,0,0,.55);padding:8px;width:auto!important;height:auto!important;max-height:none!important}.adk-maximized>canvas{flex:1 1 auto;min-height:0;width:100%!important;height:auto!important}.adk-style{font-size:calc(11px * var(--ui-font-scale,1));padding:1px 4px;max-width:9em;color:var(--text);background:var(--panel);border:1px solid var(--line);border-radius:4px}.adk-style:focus-visible{outline:2px solid #7b4fc9}.adk-ov[data-tool=pan]{cursor:grab}.adk-ov{position:absolute;left:0;top:0;z-index:5;pointer-events:none}.adk-ov.live{pointer-events:auto;cursor:crosshair}.adk-modal{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:9999;display:flex;align-items:center;justify-content:center}.adk-card{background:#fff;color:#222;width:min(760px,94vw);max-height:90vh;overflow:auto;padding:14px 16px;border-radius:8px;font:13px sans-serif}.adk-card h3{margin:0 0 8px}.adk-card .row{display:flex;gap:8px;align-items:center;margin:6px 0;flex-wrap:wrap}.adk-card input[type=text],.adk-card input[type=number]{padding:2px 4px}.adk-list{max-height:170px;overflow:auto;border:1px solid #ccc;padding:4px;font:11px monospace}.adk-warn{color:#b00020}.adk-prev{background:#f4f4f4;padding:6px;font:11px monospace;white-space:pre-wrap;max-height:130px;overflow:auto}');
document.head.append(css);
/* Project-site fix: v2's home page loads its hero image from the absolute path /api/launcher-image (a server route). On a static host under /REPO/ that path is outside the site, so point it at a shipped copy of the same picture (assets/launcher.png re-encoded as WebP q88, 0.31 MB instead of 3.63 MB, to stay within the initial-transfer budget). */
const fixHero=()=>document.querySelectorAll('img').forEach(i=>{const s=i.getAttribute('src')||'';if(s.startsWith('/api/launcher-image'))i.setAttribute('src','launcher_demo.webp')});
new MutationObserver(fixHero).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});fixHero();
let busy=false;
/* ---------- selection (same effect sequence as v2's own link()) ---------- */
let rev=0,rebuilding=Promise.resolve(),pendingFull=null;
/* Selection state, 3D highlight, list and plot update synchronously (fast path). v2's heavy rebuild (structure + sequence views) is coalesced:
   only the newest selection revision is rebuilt, one rebuild at a time, so quick successive selections never queue stale work. */
const timing={};
async function commit(c,ids,mode){if(busy)return;busy=true;let my;const T0=performance.now();try{
  const cur=new Set(c.selected);let nxt;if(mode==='replace')nxt=new Set(ids);else if(mode==='add')nxt=new Set([...cur,...ids]);else{nxt=new Set(cur);ids.forEach(i=>nxt.delete(i))}
  c.selected.clear();for(const id of nxt)if(c.byId.has(id))c.selected.add(id);if(c.selected.size)c.s.focus=[...c.selected][0];
  c.viewer.setSelection(c.selected);c.renderList();c.refreshPlot();c.sync121();my=++rev;timing.quick_ms=performance.now()-T0;
  window.dispatchEvent(new CustomEvent('adk-selection',{detail:{n:c.selected.size,mode,rev:my}}));}finally{busy=false}
  pendingFull=(async()=>{await new Promise(r=>setTimeout(r,50));await rebuilding;if(my!==rev)return 'superseded';rebuilding=(async()=>{try{await c.rebuild(false);if(my===rev){c.sync121();c.changed()}}catch(e){console.warn('adk rebuild',e)}})();await rebuilding;return 'done'})();}
const modeOf=e=>{const mod=e.ctrlKey||e.metaKey;return e.shiftKey&&mod?'remove':mod?'add':'replace'};
const inRect=(x,y,a,b)=>x>=Math.min(a[0],b[0])&&x<=Math.max(a[0],b[0])&&y>=Math.min(a[1],b[1])&&y<=Math.max(a[1],b[1]);
function inPoly(x,y,p){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [xi,yi]=p[i],[xj,yj]=p[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
function idsIn(plot,shape,path){const cv=plot.canvas,r=cv.getBoundingClientRect(),k=1,ids=[]; /* R10.2 D09: plot.points are CSS px (the canvas backing store is dpr-scaled), so no division by the dpr */
  for(const p of (plot.points||[])){const x=p.x/k,y=p.y/k;if(shape==='rect'?inRect(x,y,path[0],path[path.length-1]):inPoly(x,y,path))if(p.row&&p.row.id!=null)ids.push(p.row.id)}return ids}
function installBar(key,label){const c=C();if(!c||!c[key]||!c[key].canvas||c[key].__adk)return;const plot=c[key],cv=plot.canvas,host=cv.parentElement;if(!host)return;plot.__adk=true;
  if(getComputedStyle(host).position==='static')host.style.position='relative';
  const ov=$('canvas',{class:'adk-ov'});host.append(ov);let tool=null;
  const sync=()=>{const r=cv.getBoundingClientRect(),h=host.getBoundingClientRect();ov.style.left=(r.left-h.left)+'px';ov.style.top=(r.top-h.top)+'px';ov.width=r.width;ov.height=r.height;ov.style.width=r.width+'px';ov.style.height=r.height+'px'};
  const bar=$('div',{class:'adk-bar'}),sel=$('select',{class:'adk-style','aria-label':'Selection style',title:'Selection style (Rect / Lasso / Pan) and actions (All / Clear)'});
  sel.innerHTML='<optgroup label="Selection style"><option value="rect">Style: Rect</option><option value="lasso">Style: Lasso</option><option value="pan">Style: Pan</option></optgroup><optgroup label="Selection actions"><option value="act:all">All</option><option value="act:clear">Clear</option></optgroup>';
  /* R10.2 D24: one compact Style menu per plot; Rect / Lasso / Pan are modes (default Rect), All / Clear run once and the menu returns to the mode */
  const setTool=t=>{tool=t;sel.value=t;ov.classList.add('live');ov.dataset.tool=t;sync()};
  sel.addEventListener('change',()=>{const v=sel.value;if(v==='act:all'){sel.value=tool;commit(c,(plot.points||[]).map(p=>p.row.id),'replace')}else if(v==='act:clear'){sel.value=tool;commit(c,[],'replace')}else setTool(v)});
  /* R10.2 D02: Maximize / Restore this plot (the holder is lifted over the workspace; zoom, selection and Style stay as they are) */
  const mx=$('button',{type:'button',class:'adk-max','aria-label':'Maximize plot','aria-pressed':'false',title:'Maximize plot (Esc restores)'});mx.textContent='\u{2922}';
  const setMax=on=>{host.classList.toggle('adk-maximized',on);mx.setAttribute('aria-pressed',String(on));mx.textContent=on?'\u{2921}':'\u{2922}';mx.title=on?'Restore plot size':'Maximize plot (Esc restores)';mx.setAttribute('aria-label',mx.title);requestAnimationFrame(()=>{window.dispatchEvent(new Event('resize'));try{plot.draw()}catch{}sync()})};
  mx.addEventListener('click',()=>setMax(!host.classList.contains('adk-maximized')));
  const onEsc=e=>{if(!host.isConnected){document.removeEventListener('keydown',onEsc);return}if(e.key==='Escape'&&host.classList.contains('adk-maximized')){setMax(false);mx.focus()}};document.addEventListener('keydown',onEsc);
  bar.append(sel,mx);host.prepend(bar);
  let path=null,mode='replace';const g=()=>ov.getContext('2d');
  const pos=e=>{const r=ov.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  const draw=()=>{const x=g();x.clearRect(0,0,ov.width,ov.height);if(!path||path.length<2)return;x.strokeStyle='#7b4fc9';x.fillStyle='rgba(123,79,201,.12)';x.lineWidth=1.5;x.setLineDash([5,3]);x.beginPath();
    if(tool==='rect'){const a=path[0],b=path[path.length-1];x.rect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))}else{x.moveTo(...path[0]);for(const p of path)x.lineTo(...p);x.closePath()}x.fill();x.stroke()};
  ov.addEventListener('pointerdown',e=>{if(e.button!==0||!tool)return;e.preventDefault();ov.setPointerCapture(e.pointerId);if(tool==='pan'||e.shiftKey){plot.panStart(e.clientX,e.clientY);return}mode=modeOf(e);path=[pos(e)]});
  ov.addEventListener('wheel',e=>{if(plot.zoomAt(e.clientX,e.clientY,e.deltaY))e.preventDefault()},{passive:false});
  const stopAll=()=>{path=null;plot.panEnd();const x=g();x.clearRect(0,0,ov.width,ov.height)};ov.addEventListener('pointercancel',stopAll);ov.addEventListener('lostpointercapture',()=>{if(path)stopAll()});window.addEventListener('blur',stopAll);
  ov.addEventListener('pointermove',e=>{if(plot.panning){plot.panTo(e.clientX,e.clientY);return}if(!path)return;const p=pos(e);if(tool==='rect')path=[path[0],p];else path.push(p);draw()});
  ov.addEventListener('pointerup',async e=>{if(plot.panning){plot.panEnd();return}if(!path)return;const p=path;path=null;g().clearRect(0,0,ov.width,ov.height);if(p.length<2||(Math.max(...p.map(q=>q[0]))-Math.min(...p.map(q=>q[0]))<4&&Math.max(...p.map(q=>q[1]))-Math.min(...p.map(q=>q[1]))<4)){const hit=plot.closest(p[0]);if(hit&&plot.pick)plot.pick(hit.row.id);return}const ids=idsIn(plot,tool,p);if(window.ADK_TOOLS)window.ADK_TOOLS.lastShape={tool,path:p.map(q=>[q[0],q[1]]),mode,plot:key,n:ids.length};await commit(c,ids,mode)});
  window.addEventListener('resize',sync);new ResizeObserver(sync).observe(cv);setTool('rect');}
/* ---------- FASTA / CSV export ---------- */
const sidOf=n=>/^[0-9a-f]{20}(_[OCU])?$/.test(n||'')?n.slice(0,20):n;
const OKEXT=['.fasta','.fa','.faa','.csv','.tsv'],BADCH=/[\\/:*?"<>|\x00-\x1f]/;
const checkName=n=>{if(!n)return 'File name is empty';if(BADCH.test(n)||n.startsWith('.'))return 'File name has invalid characters';if(!OKEXT.some(x=>n.toLowerCase().endsWith(x)))return 'Extension must be one of '+OKEXT.join(' ');return ''};
async function designHistory(){try{const r=await fetch('data/bundle/designs.tsv.gz');if(!r.ok)return null;const t=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();const L=t.split('\n').filter(Boolean),h=L[0].split('\t');return {head:h,rows:L.slice(1).map(l=>Object.fromEntries(l.split('\t').map((v,i)=>[h[i],v])))}}catch{return null}}
function buildFasta(recs,o){const out=[];const warn=[];for(const r of recs){let s=r.sequence||'';if(!s){warn.push(r.sid+': empty/missing sequence, skipped');continue}
  if(o.mode==='region'){const a=o.start,b=o.end;if(!(a>=1&&b>=a&&b<=s.length)){warn.push(r.sid+': range '+a+'-'+b+' outside 1-'+s.length+', skipped');continue}s=s.slice(a-1,b)}
  if(!o.keepGaps)s=s.replace(/-/g,'');if(!s){warn.push(r.sid+': empty after region/gap removal, skipped');continue}
  out.push('>'+r.sid+'\n'+s.replace(/(.{80})/g,'$1\n').replace(/\n$/,''))}return {text:out.join('\n')+(out.length?'\n':''),n:out.length,warn}}
function download(name,text,mime){const u=URL.createObjectURL(new Blob([text],{type:mime||'text/plain'}));const a=$('a',{href:u,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6000)}
async function openDialog(){const c=C();if(!c)return;const data=await c.ensureSequences113();const bySid=new Map();
  for(const r of data.rows){const sid=sidOf(r.name);if(!bySid.has(sid))bySid.set(sid,{sid,sequence:r.sequence||r.full_sequence||'',models:[]});bySid.get(sid).models.push(r.id)}
  const pickedSids=new Set([...c.selected].map(id=>sidOf((c.byId.get(id)||{}).name)));const chosen=new Set(pickedSids);const dh=await designHistory();
  const L=Math.max(0,...[...bySid.values()].map(v=>v.sequence.length));let userName=null;const q=$('input',{type:'text',placeholder:'search ID'});
  const nameIn=$('input',{type:'text',style:'width:320px'}),warn=$('div',{class:'adk-warn'}),prev=$('div',{class:'adk-prev'}),list=$('div',{class:'adk-list'}),cnt=$('span');
  const ext=$('select',{},$('option',{value:'fasta'},'FASTA'),$('option',{value:'csv'},'CSV (design history)'),$('option',{value:'tsv'},'TSV (design history)'));
  const mode=$('select',{},$('option',{value:'full'},'Full-length sequence'),$('option',{value:'region'},'Selected residue region (1-based, inclusive)'),$('option',{value:'aln',disabled:'true'},'Selected alignment region (no alignment available here)'));
  const st=$('input',{type:'number',value:'1',min:'1',style:'width:70px'}),en=$('input',{type:'number',value:String(L),min:'1',style:'width:70px'}),gaps=$('select',{},$('option',{value:'keep'},'Keep gaps'),$('option',{value:'remove'},'Remove gaps'));
  const defName=()=>'adk_selected_'+chosen.size+'seqs_'+(mode.value==='region'?'res'+st.value+'-'+en.value:'full')+'.'+ext.value;
  const recs=()=>[...chosen].filter(s=>bySid.has(s)).map(s=>bySid.get(s));
  const opts=()=>({mode:mode.value,start:+st.value,end:+en.value,keepGaps:gaps.value==='keep'});
  const dl=$('button',{},'Download');
  function refresh(){list.replaceChildren();const f=q.value.toLowerCase();for(const v of bySid.values()){if(f&&!v.sid.includes(f))continue;const cb=$('input',{type:'checkbox'});cb.checked=chosen.has(v.sid);cb.onchange=()=>{cb.checked?chosen.add(v.sid):chosen.delete(v.sid);refresh()};list.append($('label',{style:'display:block'},cb,' '+v.sid+'  ('+v.models.length+' structure'+(v.models.length>1?'s':'')+')'))}
    cnt.textContent='Selected sequences: '+chosen.size+' (FASTA is de-duplicated by sequence ID; several structures of one sequence count once)';
    if(userName===null)nameIn.value=defName();const w=[],fatal=[];if(ext.value==='fasta'&&mode.value==='region'){const o=opts();if(!(o.start>=1&&o.end>=o.start&&o.end<=L))fatal.push('Invalid residue range '+o.start+'-'+o.end+' (valid: 1-'+L+'); nothing is truncated silently')}
    const nm=checkName(nameIn.value);if(nm)fatal.push(nm);if(!chosen.size)fatal.push('No sequence selected');
    const fa=ext.value==='fasta'?buildFasta(recs(),opts()):null;if(fa&&fa.warn.length)w.push(...fa.warn.slice(0,4));if(fa&&!fa.n&&chosen.size)fatal.push('Nothing to export');
    warn.textContent=[...fatal,...w].join(' | ');dl.disabled=fatal.length>0;
    prev.textContent=ext.value==='fasta'?(fa.n?fa.text.split('\n').slice(0,10).join('\n')+'\n… preview shows the first 5 records only; the file contains all '+fa.n+' sequences':'(empty)'):'(design-history table; '+(dh?'':'design table not available in this build')+')'}
  dl.onclick=()=>{const n=nameIn.value;if(checkName(n))return;if(ext.value==='fasta')download(n,buildFasta(recs(),opts()).text,'text/plain');else{const sep=ext.value==='tsv'?'\t':',',keep=new Set(chosen);const rows=dh?dh.rows.filter(r=>keep.has(r.sequence_id)):[];const head=dh?dh.head:['sequence_id'];const qt=v=>/[",\n\t]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;download(n,[head.join(sep),...rows.map(r=>head.map(h=>qt(r[h]??'NA')).join(sep))].join('\n')+'\n','text/csv')}};
  nameIn.oninput=()=>{userName=nameIn.value;refresh()};const reset=$('button',{onclick:()=>{userName=null;refresh()}},'Reset to default');
  for(const e of [q,mode,st,en,gaps,ext])e.addEventListener('input',refresh);
  const sa=$('button',{onclick:()=>{for(const v of bySid.values())chosen.add(v.sid);refresh()}},'Select all'),da=$('button',{onclick:()=>{chosen.clear();refresh()}},'Deselect all');
  const close=$('button',{onclick:()=>m.remove()},'Close');
  const m=$('div',{class:'adk-modal'},$('div',{class:'adk-card'},$('h3',{},'Export sequences / design history'),$('div',{class:'row'},'Format',ext,mode),$('div',{class:'row'},'Residues',st,'–',en,gaps,$('small',{},'(residue numbers are 1-based inclusive; alignment columns are separate)')),$('div',{class:'row'},q,sa,da,cnt),list,$('div',{class:'row'},'File name',nameIn,reset),warn,prev,$('div',{class:'row'},dl,close)));
  document.body.append(m);refresh();window.ADK_TOOLS.last={chosen,bySid,opts,state:()=>({name:nameIn.value,warn:warn.textContent,disabled:dl.disabled,userName})};}
function addExportButton(){if(document.getElementById('adkExportBtn'))return;const spot=document.getElementById('exportSnapshot124');
  if(!spot)return;spot.before($('button',{id:'adkExportBtn',title:'Export FASTA / CSV / ZIP of sequences and structure metadata',onclick:()=>(window.DEMO_EXPORT?window.DEMO_EXPORT.open():openDialog())},'Export FASTA/CSV…'))}
window.ADK_TOOLS={timing,settled:()=>pendingFull||Promise.resolve('idle'),commit:(ids,mode)=>commit(C(),ids,mode||'replace'),idsIn,buildFasta,checkName,openDialog,modeOf,inPoly};
/* Controls that need a server (own-file import, server file browser, deleting the data set, Python console, server ZIP export) are visibly disabled with the reason, instead of failing when pressed. */
const NEED_SERVER=['openOnServerFs','loadServerPath','loadDirectory','loadStructure','loadZip','clearAll143','clearAnalyses143','exportZip','sendToSomato','consoleButton127'],WHY='Not available in the web demo: this needs the desktop application or a local server (fixed published data set).';
document.head.append($('style',{},'.adk-unsupported{cursor:not-allowed!important}.adk-note{font:11px sans-serif;color:#7a5a00;background:#fff7e0;border:1px solid #e7cf8a;border-radius:4px;padding:3px 6px;margin:4px 0}'));
function lockServerControls(){for(const id of NEED_SERVER){const b=document.getElementById(id);if(b&&!b.dataset.adkLocked){b.dataset.adkLocked='1';b.disabled=false;b.setAttribute('data-demo-unavailable',WHY);b.title=WHY;b.classList.add('adk-unsupported')}}const anchor=document.getElementById('openOnServerFs')||document.getElementById('loadDirectory');if(anchor&&!document.getElementById('adkDataNote')){const host=anchor.closest('.section')||anchor.parentElement;host.prepend($('div',{id:'adkDataNote',class:'adk-note'},'Web demo: fixed published AdK data set (401 sequences, 1,203 AF3 structures). Loading your own files and deleting data need the desktop application.'))}}
/* Design attributes of this data set (from the imported table) are offered to v2's own filter and colour menus: v2 only lists registry metrics there. v2's filter code is untouched. */
const OURKEYS={mutation_count:'Mutation count',wt_identity:'WT identity',sampling_temp:'Sampling temperature',mut_bin_code:'Mutation bin (1-4)',wt_bias:'WT bias (design)',nll_O:'NLL Open',nll_C:'NLL Closed',delta_nll_O:'delta NLL Open (vs WT)',delta_nll_C:'delta NLL Closed (vs WT)',mean_nll:'Mean NLL',worst_nll:'Worst-state NLL',nll_range:'NLL range',rmsd_LIDNMP_O:'LID+NMP RMSD to Open',rmsd_LIDNMP_C:'LID+NMP RMSD to Closed',rmsd_CORE_O:'CORE RMSD to Open',rmsd_CORE_C:'CORE RMSD to Closed',dist_LID_CORE:'LID-CORE distance',dist_NMP_CORE:'NMP-CORE distance',rotation_deg:'LID rotation (deg)',native_contacts_O:'Native contacts Open',native_contacts_C:'Native contacts Closed',predicted_state_code:'Predicted state (0 O,1 C,2 ambiguous,3 out of range)',condition_code:'Prediction condition (0 O,1 C,2 none)',pareto_front:'Pareto front (0/1)'};
function extendVariables(c){if(!c||!c.rows||!c.rows.length||!c.metricKeys)return;const ours=Object.keys(OURKEYS).filter(k=>c.rows.some(r=>Number.isFinite(r[k])));let changed=false;for(const k of ours)if(!c.metricKeys.includes(k)){c.metricKeys.push(k);changed=true}
  for(const id of ['filterVariable','colorBy']){const s=document.getElementById(id);if(!s)continue;const have=new Set([...s.options].map(o=>o.value));for(const k of ours)if(!have.has(k)){s.append($('option',{value:k},OURKEYS[k]));changed=true}}return changed}
function hookVariables(c){if(!c||c.__adkVars||typeof c.variables!=='function')return;c.__adkVars=true;const old=c.variables.bind(c);c.variables=(...a)=>{const r=old(...a);extendVariables(c);return r};extendVariables(c)}
setInterval(()=>{lockServerControls();const c=C();hookVariables(c);if(!c)return;for(const [k,l] of PLOTS)try{installBar(k,l)}catch(e){(window.__adk_err=window.__adk_err||[]).push(k+': '+e.message);console.warn('adk bar',k,e)}try{addExportButton()}catch(e){(window.__adk_err=window.__adk_err||[]).push('export: '+e.message)}},1500);
})();
