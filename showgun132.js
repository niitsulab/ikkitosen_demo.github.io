/* Final inspector composition. Reparent real controls; never duplicate IDs/listeners. */
import {$,esc,toast} from './common.js';
import {palettes132,paletteColor132} from './palettes132.js';
const el=(tag,cls,html='')=>{const n=document.createElement(tag);n.className=cls;n.innerHTML=html;return n};
const safe=f=>(...a)=>Promise.resolve().then(()=>f(...a)).catch(e=>{if(e.name!=='AbortError')toast(e.message)});
const section=(name,key)=>{const n=el('section','flow-block132',`<h3>${name}</h3>`);n.dataset.flow132=key;return n;};
function takeLabel(n){if(!n)return null;if(n.parentElement?.tagName==='LABEL')return n.parentElement;const wrap=el('div','field132');if(n.previousElementSibling?.tagName==='LABEL')wrap.append(n.previousElementSibling);wrap.append(n);return wrap;}
export function enhanceShowGUN132(ctrl){
 const root=ctrl.root,s=ctrl.s;root.classList.add('release132');s.sequenceView132??=true;s.displayDomain132??='sequence';s.heatPalette132??='aurora';
 const display=$('displayPane121'),analysis=$('analysisPane121'),seq=root.querySelector('.sequence-tools121'),str=root.querySelector('.structure-tools121');
 const displayNav=el('nav','display-domains132','<button data-display132="sequence">Sequence</button><button data-display132="structure">Structure</button>'),ds=el('div','display-sequence132'),dt=el('div','display-structure132');
 ds.id='displaySequence132';dt.id='displayStructure132';for(const n of [...display.children])dt.append(n);display.append(displayNav,ds,dt);
 const seqSettings=section('Sequence display','sequence-display');
 const toolbar=ctrl.sequenceRegion?.querySelector('.toolbar113');if(toolbar)seqSettings.append(toolbar);
 const zoom=$('seqZoom')?.closest('.seq-zoom-row');if(zoom){seqSettings.append(el('label','','Column width'),zoom);}
 seqSettings.append(el('label','','Heatmap palette'),el('select','full',Object.entries(palettes132).map(([k,p])=>`<option value="${k}">${p.name}</option>`).join('')));
 const palette=seqSettings.lastElementChild;palette.id='heatPalette132';palette.value=s.heatPalette132;
 const swatch=el('div','palette-swatch132');seqSettings.append(swatch);ds.append(seqSettings);
 function paintPalette(){s.heatPalette132=palette.value;const g=ctrl.sequenceGrid113;if(g){g.palette132=s.heatPalette132;g.draw();}swatch.style.background='linear-gradient(90deg,'+palettes132[s.heatPalette132].stops.map(c=>`rgb(${c})`).join(',')+')';paintLegend();}
 function paintLegend(){const mode=s.sequenceAnalysisMode||'rank',bar=root.querySelector('.sequence-legend-host110 .heat-bar110');if(!bar)return;const diff=['consensus_diff','ref_diff'].includes(mode),stops=Array.from({length:20},(_,i)=>{let t=i/19;if(mode==='rank')t=1-t;if(diff)t=i<10?.05:.8;return `rgb(${paletteColor132(t,s.heatPalette132,['charge','hydropathy'].includes(mode))})`;});bar.style.background='linear-gradient(90deg,'+stops.join(',')+')';}
 const legendHost=root.querySelector('.sequence-legend-host110'),legendWatch=new MutationObserver(paintLegend);if(legendHost)legendWatch.observe(legendHost,{childList:true,subtree:true});
 palette.onchange=()=>{paintPalette();ctrl.changed();};paintPalette();
 const side=$('sidechainToggle126'),toggle=el('button','full','Sequence view');toggle.id='sequenceViewToggle132';side.after(toggle);
 const hint=el('small','toggle-status132');toggle.after(hint);
 function paintToggles(){const on=s.sidechains==='all';side.classList.toggle('active',on);side.setAttribute('aria-pressed',String(on));side.textContent='Show sidechain \u00b7 licorice  '+(on?'ON':'OFF');toggle.classList.toggle('active',s.sequenceView132);toggle.setAttribute('aria-pressed',String(s.sequenceView132));toggle.textContent='Sequence view  '+(s.sequenceView132?'ON':'OFF');root.classList.toggle('ribbons-off132',!s.sequenceView132);hint.textContent='Applied to every visible structure. Sequence rows scroll vertically after three.';}
 const setSide=safe(async()=>{s.sidechains=s.sidechains==='all'?'none':'all';$('sidechains').value=s.sidechains;ctrl.meshCache114?.clear();paintToggles();await ctrl.rebuild(false);const count=(ctrl.viewer.models||[]).reduce((n,m)=>n+(m.meta.sidechainBonds132||0),0);if(s.sidechains==='all'&&!count)toast('No sidechain bonds in the visible atom coordinates. CA-only models cannot provide atomistic sidechains.');ctrl.changed();});side.onclick=setSide;
 toggle.onclick=safe(async()=>{s.sequenceView132=!s.sequenceView132;paintToggles();if(s.sequenceView132)await ctrl.renderRibbons126();ctrl.viewer.request();ctrl.changed();});paintToggles();
 // The legacy select is state plumbing only; the toggle is the sole sidechain UI.
 if($('sidechains')?.parentElement){$('sidechains').parentElement.hidden=true;$('sidechains').parentElement.classList.add('legacy-side132');}
 const actions=root.querySelector('.view-actions120');if(actions){actions.classList.add('display-actions132');dt.querySelector('.sidechain126')?.after(actions);}
 const setDisplay=domain=>{s.displayDomain132=domain;ds.hidden=domain!=='sequence';dt.hidden=domain!=='structure';displayNav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.display132===domain));};ctrl.setDisplayDomain132=setDisplay;
 displayNav.querySelectorAll('button').forEach(b=>b.onclick=()=>{setDisplay(b.dataset.display132);ctrl.changed();});setDisplay(s.displayDomain132);
 const oldSwitch=ctrl.switchView114.bind(ctrl);ctrl.switchView114=async mode=>{setDisplay(mode==='sequence'?'sequence':'structure');const v=await oldSwitch(mode);paintToggles();return v;};
 const oldRead=ctrl.readControls.bind(ctrl);ctrl.readControls=()=>{const sideValue=s.sidechains;const v=oldRead();s.sidechains=sideValue;$('sidechains').value=sideValue;return v;};
 // Exactly four top-level workflow sections per analysis domain.
 const groups=root.querySelector('.saved-groups121');groups.querySelector('h3').textContent='Selection group';groups.classList.remove('section');groups.classList.add('flow-block132');groups.dataset.flow132='selection';
 const seqAdd=$('addSequence126').closest('.sequence-compute126');seqAdd.classList.remove('section');seqAdd.classList.add('flow-block132');seqAdd.dataset.flow132='add';seqAdd.querySelector('h3').textContent='Add analysis';$('addSequence126').textContent='Add analysis';
 const seqCompute=section('Compute','compute'),seqGroup=el('div','group-slot132'),seqExport=root.querySelector('.sequence-export126');seqGroup.dataset.flowSlot132='selection';seqExport.classList.add('flow-block132');seqExport.dataset.flow132='export';seqCompute.append($('computeSequence126'));
 const seqInputs=el('div','sequence-inputs132');seqCompute.append(seqInputs);
 const seqSelection=el('div','scope-fields132');const suiteScope=takeLabel($('suiteScope120')),logoScope=takeLabel($('logoScope126'));seqSelection.append(suiteScope,logoScope);
 const templates=root.querySelector('.templates127');if(templates){const det=el('details','template-fold132','<summary>Templates</summary>');det.append(templates);seqAdd.append(det);}
 for(const n of [...seq.children])if(![seqAdd,seqExport].includes(n))seqInputs.append(n);
 // Empty introductory sections / legacy consensus are not extra workflow steps.
 seqInputs.querySelectorAll('.section').forEach(n=>{if(n.querySelector('p')&&!n.querySelector('input,select,button,textarea'))n.hidden=true;});
 const strAdd=section('Add analysis','add'),strGroup=el('div','group-slot132');strGroup.dataset.flowSlot132='selection';
 const extension=root.querySelector('.extension-tools');if(extension){extension.querySelector('h3').hidden=true;strAdd.append(extension);}
 const strCompute=$('computeChosen').closest('.section');strCompute.classList.remove('section');strCompute.classList.add('flow-block132');strCompute.dataset.flow132='compute';
 const strScope=takeLabel($('computeScope')),strSelection=el('div','scope-fields132');strSelection.append(strScope);
 const strExport=root.querySelector('.compute-export126');strExport.classList.remove('section');strExport.classList.add('flow-block132');strExport.dataset.flow132='export';
 const strSettings=el('div','structure-inputs132');strCompute.append(strSettings);
 for(const n of [...str.children])if(![strAdd,strCompute,strExport,extension].includes(n))strSettings.append(n);
 const tools=root.querySelector('.scientific-tools126');if(tools){tools.remove();const toolcopy=el('div','tool-slot132');strAdd.append(toolcopy);toolcopy.append(tools);}
 const pickedExport=$('suiteExport120');if(pickedExport)seqExport.append(pickedExport);
 seq.replaceChildren(seqAdd,seqGroup,seqCompute,seqExport);str.replaceChildren(strAdd,strGroup,strCompute,strExport);
 // Saved group storage is shared, not cloned. Only active domain owns its controls.
 const groupFields=el('div','group-targets132');groups.querySelector('h3').after(groupFields);groupFields.append(seqSelection,strSelection);
 function layoutAnalysis(){const domain=s.analysisInspector121||'sequence';(domain==='sequence'?seqGroup:strGroup).append(groups);seqSelection.hidden=domain!=='sequence';strSelection.hidden=domain!=='structure';if(tools)(domain==='sequence'?seqAdd:strAdd).append(tools);const kind=$('sequenceComputeKind126').value;logoScope.hidden=kind!=='logo';suiteScope.hidden=kind==='logo';}
 for(const b of root.querySelectorAll('[data-analysis-inspector]'))b.addEventListener('click',layoutAnalysis,{signal:ctrl.signal});
 $('sequenceComputeKind126').addEventListener('change',layoutAnalysis,{signal:ctrl.signal});
 const oldSuiteOpen=ctrl.onSuiteOpen121;ctrl.onSuiteOpen121=(...a)=>{oldSuiteOpen?.(...a);layoutAnalysis();};
 const oldUI=ctrl.sequenceUI.bind(ctrl);ctrl.sequenceUI=()=>{oldUI();layoutAnalysis();paintToggles();};
 layoutAnalysis();
 // Resizing happens after flex layout, including collapsed inspector and split dock.
 let resizeFrame=0;const resize=()=>{if(resizeFrame||ctrl.closed)return;resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;ctrl.sequenceGrid113?.draw();ctrl.viewer.request();ctrl.plot?.draw();ctrl.sequencePlot121?.draw();ctrl.suite120?.redraw126?.();});};
 const ro=new ResizeObserver(resize);ro.observe(root.querySelector('.center'));ro.observe(ctrl.sequenceGrid113.frame);
 const oldInspector=ctrl.setInspector121.bind(ctrl);ctrl.setInspector121=(...a)=>{const v=oldInspector(...a);resize();return v;};
 root.querySelectorAll('[data-inspector],#openInspector124').forEach(n=>n.addEventListener('click',resize,{signal:ctrl.signal}));
 ctrl.onDispose(()=>{legendWatch.disconnect();ro.disconnect();cancelAnimationFrame(resizeFrame)});
}
