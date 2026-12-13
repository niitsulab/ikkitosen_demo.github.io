/* R10.2 D27: one capability registry for features the web demo cannot offer. A matched control looks unavailable (muted, aria-disabled), never runs its real handler and shows the shared "Not available in the web demo" dialog (DEMO_R5.unavailable). */
(()=>{'use strict';
const WHY={
 FILE:['Loading your own files','The demo uses a fixed, published dataset.\nTo import your own files, use the full IkkiTosen application.'],
 SYSTEM:['Adding, editing or removing your own Systems','The demo uses a fixed, published dataset.\nTo load or edit your own Systems, use the full IkkiTosen application.'],
 CUSTOM:['Custom analysis','The demo supports selected browser-based analyses and\nprecomputed results. New backend analyses and custom scripts\nrequire the full IkkiTosen application.'],
 TOOLS:['External analysis tools','This operation requires the local backend of the full\nIkkiTosen application.'],
 VIDEO:['Video export','Video rendering and encoding require the full IkkiTosen\napplication. Snapshot export remains available in the demo.'],
 WORKSPACE:['This workspace operation','The demo has no server-side workspace to export or modify.\nUse the full IkkiTosen application.']};
const F=[ // [feature id, reason key, control ids, extra CSS selectors, text regex]
 ['showgn.file.server','FILE',['openOnServerFs','loadServerPath'],[],null],
 ['showgn.file.local','FILE',['loadDirectory','loadStructure','loadZip','loadReference','seqRefFileButton113'],[],null],
 ['somato.file.system','FILE',['loadSystem','chooseSystemFiles','chooseSystemFolder','chooseTopology','chooseTrajectory','serverTopologyFs','serverTrajectoryFs','somaTopologyLoad143','somaTrajectoryLoad143'],[],null],
 ['somato.system.edit','SYSTEM',['somaAddSystem143','clearSomaAll'],[],null],
 ['analysis.custom','CUSTOM',['addAnalysis','addSequence126','getTemplate','importAnalysis','importAnalysisServerFs','runPython','consoleButton127'],['.analysis-add143','.add-analysis141'],/^Add analysis(?:\.\.\.|…)?$/i],
 ['tools.external','TOOLS',['esmInstall140','esmCheck140'],['.scientific-tools126 [data-check]','.scientific-tools126 [data-setup]'],/^Install PLM backend$/i],
 ['somato.video.export','VIDEO',['renderMovie','cancelMovie'],[],null],
 ['showgn.workspace','WORKSPACE',['exportZip','sendToSomato','clearAll143','clearAnalyses143'],[],null]];
const byId=new Map(),sels=[],rx=[];
for(const [fid,why,ids,css,re] of F){const e={featureId:fid,available:false,reason:why,label:WHY[why][0],body:WHY[why][1]};for(const i of ids)byId.set(i,e);for(const s of css)sels.push([s,e]);if(re)rx.push([re,e])}
function lookup(el){const b=el?.closest?.('button,[data-demo-cap]');if(!b||b.closest('.demo-r5-dialog,.demo-analysis-inline,.r4back'))return null;if(byId.has(b.id))return byId.get(b.id);for(const [s,e] of sels)if(b.matches(s))return e;const t=b.textContent.trim();for(const [r,e] of rx)if(r.test(t))return e;return null}
const NOTE='Not available in the web demo (full IkkiTosen application only)';
function mark(b,e){if(b.dataset.demoUnavailable!==e.featureId){b.dataset.demoUnavailable=e.featureId;b.setAttribute('aria-disabled','true');b.classList.add('adk-unsupported');b.classList.remove('active');if(!/web demo/i.test(b.title||''))b.title=NOTE}if(b.disabled)b.disabled=false}
function apply(root=document){for(const b of root.querySelectorAll('button')){const e=lookup(b);if(e)mark(b,e)}}
function note(){const s=document.getElementById('renderMovie');if(s&&!s.parentElement.querySelector('.demo-cap-note')){const n=document.createElement('small');n.className='demo-cap-note';n.textContent='Video export is not available in the web demo. Snapshot PNG is available.';s.after(n);for(const id of ['renderStart','renderEnd','renderCount','renderFormat'])document.getElementById(id)?.closest('div,label,select')?.classList.add('demo-cap-dim')}}
let pending=false;const run=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;apply();note()})};
function popup(e,opener){if(window.DEMO_R5)window.DEMO_R5.unavailable(e.label,e.body,opener)}
// click / Enter / Space on a marked control: the real handler never runs (capture phase, before every app handler)
document.addEventListener('click',ev=>{const t=ev.target;if(t?.matches?.('input[type=file]')&&!t.closest('.demo-r5-dialog,[data-demo-file-ok]')){ev.preventDefault();ev.stopImmediatePropagation();popup({label:WHY.FILE[0],body:WHY.FILE[1]},document.activeElement);return}
 const e=lookup(t);if(!e)return;ev.preventDefault();ev.stopImmediatePropagation();popup(e,t.closest('button'))},true);
for(const type of ['dragover','drop'])document.addEventListener(type,ev=>{if(![...(ev.dataTransfer?.types||[])].includes('Files'))return;ev.preventDefault();if(type==='drop'){ev.stopImmediatePropagation();popup({label:WHY.FILE[0],body:WHY.FILE[1]},document.activeElement)}},true);
new MutationObserver(ms=>{for(const m of ms){if(m.type==='attributes'){const e=m.target.tagName==='BUTTON'&&lookup(m.target);if(e)mark(m.target,e);continue}for(const n of m.addedNodes)if(n.nodeType===1)apply(n.tagName==='BUTTON'?{querySelectorAll:()=>[n]}:n)}run()}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
document.addEventListener('DOMContentLoaded',run);run();
window.DEMO_CAP={features:F.map(([featureId,reason,ids,css])=>({featureId,reason,ids,css,available:false})),lookup,apply,why:WHY};
})();
