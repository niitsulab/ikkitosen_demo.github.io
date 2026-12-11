/* 1.0.35: ShowGN naming, dual structure-analysis panes, shared task cancel. */
import {$,api,toast} from './common.js';
import {Distribution,label} from './plot.js';
import {metricColor} from './geometry.js';
const el=(tag,cls,html='')=>{const n=document.createElement(tag);n.className=cls;n.innerHTML=html;return n};
const rgbForId=(ctrl,id)=>{
 const i=ctrl.rowIndex114?.get(id)??ctrl.rows.findIndex(r=>r.id===id),mode=ctrl.s?.color||'identity';
 const rows=ctrl.values?.()||ctrl.rows||[],row=rows.find(r=>r.id===id)||ctrl.byId?.get(id)||{};
 let c;if(mode==='identity')c=metricColor(Math.max(0,i),'cluster',0,7);
 else if(mode==='plddt'){const v=Number(row.mean_plddt);c=metricColor(Number.isFinite(v)?v:50,'plddt',0,100);}
 else{const vals=rows.map(r=>Number(r[mode])).filter(Number.isFinite),lo=vals.length?Math.min(...vals):0,hi=vals.length?Math.max(...vals):1,v=Number(row[mode]);c=metricColor(Number.isFinite(v)?v:lo,mode,lo,hi);}
 return c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255));
};
export function enhanceShowGN133(ctrl){
 const root=ctrl.root,s=ctrl.s;root.classList.add('release133');
 ctrl.identityColor133=id=>rgbForId(ctrl,id);
 if(ctrl.sequenceGrid113){ctrl.sequenceGrid113.modelColor133=ctrl.identityColor133;ctrl.sequenceGrid113.draw?.();}
 installStructureSplit133(ctrl);
 // Existing ribbons already share one X scrollbar. The 1.0.35 CSS enlarges its hit area.
}
function installStructureSplit133(ctrl){
 const s=ctrl.s;
 const panel=$('plotPanel'),tabs=$('variableTabs'),holder=$('plotHolder'),tools=$('plotTools');if(!panel||!tabs||!holder||!tools)return;
 const resultBar=$('resultBar114')||tabs.parentElement;
 const left=el('section','structure-plot-pane133 left133'),right=el('section','structure-plot-pane133 right133');
 const leftTitle=el('div','structure-plot-title133','<b>LEFT</b><span data-summary>Structure analysis</span>');
 const rightTitle=el('div','structure-plot-title133','<b>RIGHT</b><span data-summary>Choose the third variable for a second plot</span>');
 // R10.2 D07: Left only / Left + Right / Right only (hidden plots keep axes, ranges and selection)
 const seg=()=>{const d=el('span','view-seg133');d.setAttribute('role','group');d.setAttribute('aria-label','Structure plots shown');for(const [v,t] of [['left','Left'],['both','Both'],['right','Right']]){const b=el('button','');b.type='button';b.dataset.v=v;b.textContent=t;b.title=v==='both'?'Show Left and Right plots':'Show only the '+t+' plot';b.onclick=()=>{s.structureView133=v;render();requestAnimationFrame(()=>{ctrl.refreshPlot?.();ctrl.plot.draw?.();rightPlot.draw();});ctrl.changed?.();};d.append(b);}return d;};
 leftTitle.append(seg());rightTitle.append(seg());
 const stack=()=>{const w=panel.clientWidth;panel.classList.toggle('stacked133',panel.classList.contains('paired133')&&w<2*300+8);};
 new ResizeObserver(()=>{stack();}).observe(panel);
 left.append(leftTitle,resultBar,holder,tools);
 const rightTabs=el('div','tabs structure-tabs133');
 const rightHolder=el('div','plot-holder structure-plot-holder133');const rightCanvas=document.createElement('canvas');rightCanvas.id='structurePlotRight133';rightHolder.append(rightCanvas);
 const rightTools=el('div','plot-tools structure-plot-tools133','<span data-axis-note></span><span class="grow"></span><small>Independent 1D / 2D view</small>');
 right.append(rightTitle,rightTabs,rightHolder,rightTools);panel.replaceChildren(left,right);panel.classList.add('structure-split133');
 s.structureAxesRight133??=[];if(!Array.isArray(s.structureAxesRight133))s.structureAxesRight133=[];
 const rightPlot=new Distribution(rightCanvas,id=>ctrl.pick(id,false).catch(e=>toast(e.message)),bounds=>ctrl.plot.filter?.(bounds));ctrl.structurePlotRight133=rightPlot;ctrl.plot.setSelectionColorOnly?.(true);rightPlot.setSelectionColorOnly?.(true);
 function sanitize(){const keys=new Set(ctrl.metricKeys||[]);s.axes=(s.axes||[]).filter(k=>keys.has(k)).slice(0,2);s.structureAxesRight133=(s.structureAxesRight133||[]).filter(k=>keys.has(k)&&!s.axes.includes(k)).slice(0,2);}
 function summary(axes){if(!axes.length)return 'No variables selected';return `${axes.length}D · ${axes.map(label).join(axes.length===2?' × ':'')}`;}
 function select(side,key){sanitize();const a=side==='left'?s.axes:s.structureAxesRight133,other=side==='left'?s.structureAxesRight133:s.axes;let i=a.indexOf(key);if(i>=0)a.splice(i,1);else if(other.includes(key)){toast(label(key)+' is already used in the other plot.');return;}else if(a.length<2)a.push(key);else if(side==='left'&&s.structureAxesRight133.length<2&&!s.structureAxesRight133.includes(key)){s.structureAxesRight133.push(key);}else{toast('This plot already has two axes. Turn one off first.');return;}render();refresh();ctrl.changed();}
 function buttons(host,side,axes){host.replaceChildren();for(const k of ctrl.metricKeys||[]){const b=document.createElement('button');b.textContent=label(k);const i=axes.indexOf(k);if(i>=0)b.textContent+=` [${i===0?'X':'Y'}]`;b.classList.toggle('active',i>=0);b.onclick=()=>select(side,k);host.append(b);}}
 function render(){sanitize();buttons(tabs,'left',s.axes);buttons(rightTabs,'right',s.structureAxesRight133);leftTitle.querySelector('[data-summary]').textContent=summary(s.axes);rightTitle.querySelector('[data-summary]').textContent=summary(s.structureAxesRight133);const mode=s.structureView133||'both';left.hidden=mode==='right';right.hidden=mode==='left'||(mode!=='right'&&!s.structureAxesRight133.length);panel.classList.toggle('paired133',!left.hidden&&!right.hidden);for(const sg of panel.querySelectorAll('.view-seg133 button')){const on=sg.dataset.v===mode;sg.classList.toggle('active',on);sg.setAttribute('aria-pressed',String(on));}stack();tools.querySelector('#axisNote').textContent=s.axes.length===1?'1D distribution':s.axes.length===2?'2D model distribution':'';rightTools.querySelector('[data-axis-note]').textContent=s.structureAxesRight133.length===1?'1D distribution':s.structureAxesRight133.length===2?'2D model distribution':'';}
 function refresh(){sanitize();const rows=ctrl.values(),visible=ctrl.filtered.map(r=>r.id),selected=ctrl.selected,color=ctrl.s.color==='plddt'?'mean_plddt':ctrl.s.color,resolver=ctrl.identityColor133;ctrl.plot.set(rows,s.axes,visible,selected,color,resolver);rightPlot.set(rows,s.structureAxesRight133,visible,selected,color,resolver);requestAnimationFrame(()=>rightPlot.draw());}
 ctrl.tabs=render;ctrl.refreshPlot=refresh;render();refresh();
 ctrl.onDispose(()=>{rightPlot.dispose()});
}
