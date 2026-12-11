import {normalizeWheel} from './core/wheel.js';
/* 1.0.15: scalable spherical gallery (>125 structures), restored cube gallery (<=125),
   Compatibility keywords: XYZ ANALYSIS VIEW; Drag: rotate; wheel: zoom. Renamed visually to ANALYSIS SPACE in 1.0.19.
   compare per-cell sequence bands, and low-latency large-catalog behavior. In lightweight modes only the clicked structure is meshed. */
import {$,api,esc,toast} from './common.js';
import {decode,metricColor} from './geometry.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const safe=fn=>(...a)=>Promise.resolve().then(()=>fn(...a)).catch(e=>{if(e?.name!=='AbortError')toast(e?.message||String(e));});
const node=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e;};
const meanCA=packet=>{const ca=packet.arrays.ca||[],sum=[0,0,0];let n=0;for(let i=0;i<ca.length;i+=3)if(Number.isFinite(ca[i])&&Number.isFinite(ca[i+1])&&Number.isFinite(ca[i+2])){sum[0]+=ca[i];sum[1]+=ca[i+1];sum[2]+=ca[i+2];n++;}return sum.map(v=>v/(n||1));};

function metricRGB(v,lo,hi,identityIndex=0,mode='identity'){
 const c=mode==='identity'?metricColor(identityIndex,'cluster',0,7):metricColor(v,mode,lo,hi);
 return c.map(x=>Math.round(clamp(x,0,1)*255));
}
function hashNum(text,salt=0){let h=(2166136261^salt)>>>0;for(const c of String(text)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)>>>0;}return (h>>>0)/4294967295;}

class SphereGallery115{
 constructor(ctrl,viewport){
  this.ctrl=ctrl;this.viewport=viewport;this.canvas=node('canvas','sphere-gallery115');this.canvas.id='sphereGallery115';
  this.hud=node('div','sphere-hud115');this.legend=node('div','sphere-legend115');this.hover=node('div','sphere-hover115');
  this.wrap=node('div','sphere-wrap115');this.wrap.append(this.canvas,this.hud,this.legend,this.hover);viewport.append(this.wrap);
  this.ctx=this.canvas.getContext('2d',{alpha:true});this.rows=[];this.proj=[];this.focus=null;this.metric='identity';this.low=0;this.high=1;this.last=0;this.paused=true;this.mouse={x:-1,y:-1};this.layout=null;this.yaw=0;this.pitch=.32;this.zoom=1;this.drag=null;this.suppressClickUntil=0;
  this.canvas.addEventListener('pointerdown',e=>{this.canvas.setPointerCapture?.(e.pointerId);this.drag={id:e.pointerId,x:e.offsetX,y:e.offsetY,ox:e.offsetX,oy:e.offsetY,moved:false};},{signal:ctrl.signal});
  this.canvas.addEventListener('pointermove',e=>{const r=this.canvas.getBoundingClientRect();this.mouse={x:e.clientX-r.left,y:e.clientY-r.top};if(this.drag){const dx=e.offsetX-this.drag.x,dy=e.offsetY-this.drag.y;if(Math.abs(e.offsetX-this.drag.ox)+Math.abs(e.offsetY-this.drag.oy)>4)this.drag.moved=true;this.yaw+=dx*.008;this.pitch=clamp(this.pitch+dy*.006,-1.35,1.35);this.drag.x=e.offsetX;this.drag.y=e.offsetY;}this.updateHover();},{signal:ctrl.signal,passive:true});
  this.canvas.addEventListener('pointerup',e=>{if(this.drag?.moved)this.suppressClickUntil=performance.now()+180;this.drag=null;try{this.canvas.releasePointerCapture?.(e.pointerId)}catch{}},{signal:ctrl.signal});
  this.canvas.addEventListener('pointercancel',()=>this.drag=null,{signal:ctrl.signal});
  this.canvas.addEventListener('pointerleave',()=>{this.mouse={x:-1,y:-1};this.hover.hidden=true;},{signal:ctrl.signal});
  this.canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(-normalizeWheel(e).dy*.001),.45,2.6);},{signal:ctrl.signal,passive:false});
  this.canvas.addEventListener('dblclick',()=>{this.yaw=0;this.pitch=.32;this.zoom=1;},{signal:ctrl.signal});
  this.canvas.addEventListener('click',safe(async()=>{if(performance.now()<this.suppressClickUntil)return;const p=this.nearest();if(!p)return;await ctrl.focusSphere115(p.row.id);}),{signal:ctrl.signal});
  this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(this.wrap);ctrl.signal.addEventListener('abort',()=>this.dispose(),{once:true});
  this.resize();
 }
 resize(){const r=this.wrap.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);this.w=Math.max(1,Math.round(r.width));this.h=Math.max(1,Math.round(r.height));if(this.canvas.width!==Math.round(this.w*d)||this.canvas.height!==Math.round(this.h*d)){this.canvas.width=Math.round(this.w*d);this.canvas.height=Math.round(this.h*d);this.canvas.style.width=this.w+'px';this.canvas.style.height=this.h+'px';this.ctx.setTransform(d,0,0,d,0,0);} }
 set(rows,metric,focus,layout=null){this.rows=rows||[];this.metric=metric||'identity';this.focus=focus||null;this.layout=layout?.positions?layout:null;const values=this.rows.map(r=>r[this.metric]).filter(Number.isFinite);this.low=values.length?Math.min(...values):0;this.high=values.length?Math.max(...values):1;this.wrap.classList.toggle('focused',!!this.focus);if(this.layout){const ks=this.layout.keys||['X','Y','Z'],ss=this.layout.stats||[];this.hud.innerHTML=`<b>ANALYSIS SPACE</b><span>${this.rows.length.toLocaleString()} structures</span><small>drag rotate · wheel zoom · hover / click inspect</small>`;this.legend.classList.add('axis117');this.legend.innerHTML=ks.map((k,i)=>`<div><b>${'XYZ'[i]} · ${esc(k)}</b><span>${ss[i]&&Number.isFinite(ss[i].lo)?ss[i].lo.toFixed(3):'N/A'} → ${ss[i]&&Number.isFinite(ss[i].hi)?ss[i].hi.toFixed(3):'N/A'}</span></div>`).join('');}
  else{this.hud.innerHTML=`<b>STRUCTURE CLOUD</b><span>${this.rows.length.toLocaleString()} structures</span><small>drag rotate · wheel zoom · click for molecular detail</small>`;this.legend.classList.remove('axis117');this.legend.innerHTML=this.metric==='identity'?'<span class="legend-dot115 purple"></span>Dataset identity':`<b>${esc(this.metric)}</b><span>${Number.isFinite(this.low)?this.low.toFixed(3):'N/A'}</span><i></i><span>${Number.isFinite(this.high)?this.high.toFixed(3):'N/A'}</span>`;}
  this.paused=false;if(!this.raf)this.raf=requestAnimationFrame(t=>this.draw(t));
 }
 hide(){this.wrap.hidden=true;this.paused=true;}
 show(){this.wrap.hidden=false;this.paused=false;if(!this.raf)this.raf=requestAnimationFrame(t=>this.draw(t));}
 nearest(){let best=null,bd=26;for(const p of this.proj){const d=Math.hypot(this.mouse.x-p.x,this.mouse.y-p.y);if(d<bd){bd=d;best=p;}}return best;}
 updateHover(){const p=this.nearest();if(!p){this.hover.hidden=true;return;}this.hover.hidden=false;const coords=this.layout?.positions?.get(p.row.id),axisText=coords&&this.layout?.keys?this.layout.keys.map(k=>`${k}=${Number(p.row[k]).toPrecision(4)}`).join(' · '):'';this.hover.innerHTML=`<b>${esc(p.row.name)}</b><small>${axisText|| (this.metric==='identity'?'structure':`${esc(this.metric)}: ${Number.isFinite(p.value)?p.value.toFixed(4):'N/A'}`)}</small>`;this.hover.style.left=Math.min(this.w-250,Math.max(12,p.x+14))+'px';this.hover.style.top=Math.min(this.h-70,Math.max(12,p.y+14))+'px';}
 project115(x,y,z,angle,tilt,R,cx,cy){const ca=Math.cos(angle),sa=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt),x1=x*ca-z*sa,z1=x*sa+z*ca,y1=y*ct-z1*st,z2=y*st+z1*ct,depth=(z2+1.4)/2.8,scale=.54+clamp(depth,0,1)*.95;return {x:cx+x1*R*(.88+.12*depth),y:cy+y1*R*(.88+.12*depth),z:z2,scale};}
 axisName115(k){return String(k||'').replace(/_/g,' ').replace(/\bpc(\d+)\b/ig,'PC$1').replace(/\bptm\b/ig,'pTM').replace(/\biptm\b/ig,'ipTM').replace(/\bplddt\b/ig,'pLDDT');}
 drawAxes115(g,angle,tilt,R,cx,cy){return this.drawAnalysisStage115(g,angle,tilt,R,cx,cy);}
 drawAnalysisStage115(g,angle,tilt,R,cx,cy){
  const e=.82,origin=[-e,-e,-e],axis=[['X',[e,-e,-e],'rgba(255,126,169,.88)'],['Y',[-e,e,-e],'rgba(91,232,205,.88)'],['Z',[-e,-e,e],'rgba(104,172,255,.92)']];
  g.save();g.lineCap='round';g.lineJoin='round';
  // A perspective floor replaces the old three bare axis sticks. It gives the
  // analysis space a readable scientific stage without turning it into a box.
  const corners=[[-e,-e,-e],[e,-e,-e],[e,-e,e],[-e,-e,e]].map(v=>this.project115(...v,angle,tilt,R,cx,cy));
  const floor=g.createLinearGradient(0,Math.min(...corners.map(p=>p.y)),0,Math.max(...corners.map(p=>p.y)));
  floor.addColorStop(0,'rgba(63,101,160,.025)');floor.addColorStop(1,'rgba(46,216,218,.075)');
  g.fillStyle=floor;g.beginPath();corners.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fill();
  for(let i=0;i<=8;i++){const u=-e+2*e*i/8;for(const line of [[[u,-e,-e],[u,-e,e]],[[-e,-e,u],[e,-e,u]]]){const a=this.project115(...line[0],angle,tilt,R,cx,cy),b=this.project115(...line[1],angle,tilt,R,cx,cy);g.strokeStyle=i===0||i===8?'rgba(125,211,235,.18)':'rgba(125,211,235,.075)';g.lineWidth=i===0||i===8?1:.65;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();}}
  // Soft vertical frame corners establish depth without the visual weight of a cube.
  for(const x of [-e,e])for(const z of [-e,e]){const a=this.project115(x,-e,z,angle,tilt,R,cx,cy),b=this.project115(x,e,z,angle,tilt,R,cx,cy);g.strokeStyle='rgba(165,190,235,.055)';g.lineWidth=.75;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();}
  const o=this.project115(...origin,angle,tilt,R,cx,cy),keys=this.layout?.keys||['X','Y','Z'],stats=this.layout?.stats||[];
  g.font='700 11px ui-monospace, SFMono-Regular, Consolas, monospace';
  axis.forEach(([letter,v,color],i)=>{const q=this.project115(...v,angle,tilt,R,cx,cy);g.strokeStyle=color;g.shadowColor=color;g.shadowBlur=7;g.lineWidth=1.5;g.beginPath();g.moveTo(o.x,o.y);g.lineTo(q.x,q.y);g.stroke();g.shadowBlur=0;g.fillStyle=color;g.beginPath();g.arc(q.x,q.y,2.6,0,Math.PI*2);g.fill();const name=this.axisName115(keys[i]);g.fillStyle='rgba(232,246,255,.9)';g.fillText(`${letter}  ${name}`,q.x+6,q.y-6);if(stats[i]&&Number.isFinite(stats[i].hi)){g.font='11px ui-monospace, monospace';g.fillStyle='rgba(170,196,216,.68)';g.fillText(Number(stats[i].hi).toPrecision(4),q.x+6,q.y+7);g.font='700 11px ui-monospace, monospace';}});
  g.restore();
 }
 drawCloudStage115(g,angle,R,cx,cy){g.save();g.lineWidth=.7;for(const q of [.33,.56,.78,1]){g.strokeStyle=`rgba(165,154,255,${.055+.05*q})`;g.beginPath();g.ellipse(cx,cy,R*q,R*q*.32,angle*.28,0,Math.PI*2);g.stroke();}const haze=g.createRadialGradient(cx,cy,0,cx,cy,R);haze.addColorStop(0,'rgba(132,94,255,.055)');haze.addColorStop(.58,'rgba(50,182,229,.025)');haze.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=haze;g.beginPath();g.arc(cx,cy,R,0,Math.PI*2);g.fill();g.restore();}
 draw(t){this.raf=0;if(this.paused||this.wrap.hidden||this.ctrl.closed)return;this.resize();const frameGap=this.rows.length>10000?66:this.rows.length>5000?50:this.rows.length>1500?40:28;if(t-this.last<frameGap){this.raf=requestAnimationFrame(x=>this.draw(x));return;}this.last=t;const g=this.ctx,w=this.w,h=this.h;g.clearRect(0,0,w,h);
  const cx=w*.5,cy=h*.52,R=Math.max(90,Math.min(w,h)*.39)*this.zoom,angle=this.yaw+(this.layout?0:t*.00012),tilt=this.pitch;
  const halo=g.createRadialGradient(cx,cy,R*.04,cx,cy,R*1.08);halo.addColorStop(0,this.layout?'rgba(49,191,232,.055)':'rgba(127,92,255,.07)');halo.addColorStop(.62,this.layout?'rgba(82,87,221,.025)':'rgba(63,178,220,.028)');halo.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=halo;g.beginPath();g.arc(cx,cy,R*1.08,0,Math.PI*2);g.fill();
  if(this.layout)this.drawAnalysisStage115(g,angle,tilt,R,cx,cy);else this.drawCloudStage115(g,angle,R,cx,cy);
  const arr=[];for(let i=0;i<this.rows.length;i++){const row=this.rows[i];let x,y,z;if(this.layout){const p=this.layout.positions.get(row.id);if(!p)continue;[x,y,z]=p.map(v=>v*.78);}else{const u=hashNum(row.id,11),v=hashNum(row.id,23),rr=Math.cbrt(hashNum(row.id,37))*.92,theta=Math.acos(2*u-1),phi=2*Math.PI*v;x=rr*Math.sin(theta)*Math.cos(phi);y=rr*Math.cos(theta);z=rr*Math.sin(theta)*Math.sin(phi);const wob=.024*Math.sin(t*.00052*(.65+hashNum(row.id,51))+phi*3);x+=wob*Math.cos(phi);y+=wob*Math.sin(phi*.7);z+=.014*Math.cos(t*.00043+theta*4);}
    const p=this.project115(x,y,z,angle,tilt,R,cx,cy);arr.push({row,x:p.x,y:p.y,z:p.z,wx:x,wy:y,wz:z,scale:p.scale,value:row[this.metric],rgb:metricRGB(row[this.metric],this.low,this.high,(row.identity_index142??i),this.metric)});}
  arr.sort((a,b)=>a.z-b.z);this.proj=arr;const near=this.nearest();
  // Light-density bloom is intentionally decimated for very large sets.
  if(this.layout){const stride=this.rows.length>5000?12:this.rows.length>2000?7:this.rows.length>800?4:2;g.save();g.globalCompositeOperation='lighter';for(let i=0;i<arr.length;i+=stride){const p=arr[i],rr=5+p.scale*5;g.globalAlpha=.025+.025*p.scale;g.fillStyle=`rgb(${p.rgb.join(',')})`;g.beginPath();g.arc(p.x,p.y,rr,0,Math.PI*2);g.fill();}g.restore();}
  // Focus/hover gets a vertical depth cue to the floor, making XYZ interpretation immediate.
  if(this.layout){for(const p of arr){const active=p===near||p.row.id===this.focus||this.ctrl.selected?.has(p.row.id);if(!active)continue;const q=this.project115(p.wx,-.82,p.wz,angle,tilt,R,cx,cy);g.save();g.strokeStyle=p===near?'rgba(255,255,255,.34)':'rgba(127,229,255,.2)';g.setLineDash([2,4]);g.lineWidth=.8;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.stroke();g.restore();}}
  for(const p of arr){const selected=this.ctrl.selected?.has(p.row.id),focused=p.row.id===this.focus,hover=p===near,r=1.55+p.scale*1.95+(selected?1.4:0)+(focused?2.8:0)+(hover?2.2:0),selectionActive=(this.ctrl.selected?.size||0)>0,identity=selected?metricRGB(0,0,1,this.ctrl.rowIndex114?.get(p.row.id)||0,'identity'):p.rgb,alpha=selected?1:(selectionActive?.10:.26+.62*p.scale);g.save();g.globalAlpha=alpha;g.fillStyle=`rgb(${identity.join(',')})`;const glow=focused||hover?22:selected?13:(selectionActive?0:(this.rows.length>1500?0:3));if(glow){g.shadowColor=`rgb(${identity.join(',')})`;g.shadowBlur=glow;}g.beginPath();g.arc(p.x,p.y,r,0,Math.PI*2);g.fill();if(this.layout&&this.rows.length<1100&&!focused&&!hover){g.globalAlpha=.16;g.strokeStyle='rgba(220,244,255,.4)';g.lineWidth=.55;g.beginPath();g.arc(p.x,p.y,r+2.4,0,Math.PI*2);g.stroke();}if(focused||hover){g.globalAlpha=.95;g.strokeStyle='rgba(246,252,255,.96)';g.lineWidth=1.1;g.beginPath();g.arc(p.x,p.y,r+1.7,0,Math.PI*2);g.stroke();}g.restore();}
  if(this.rows.length>2500){g.fillStyle='rgba(210,224,239,.48)';g.font='11px ui-monospace, monospace';g.textAlign='center';g.fillText(this.layout?'Analysis coordinates are normalized per axis · click any point to inspect the molecular structure':'Lightweight structure cloud · click any point for molecular detail',cx,h-16);}this.updateHover();this.raf=requestAnimationFrame(x=>this.draw(x));
 }
 dispose(){this.paused=true;cancelAnimationFrame(this.raf);this.ro?.disconnect();this.wrap.remove();}
}
async function meshOptions115(ctrl,id,extra={}){
 const row={...ctrl.byId.get(id),...ctrl.extra.get(id)},values=ctrl.values();let low=Infinity,high=-Infinity;for(const r of values){const v=r[ctrl.s.color];if(Number.isFinite(v)){low=Math.min(low,v);high=Math.max(high,v);}}if(!Number.isFinite(low)){low=0;high=1;}
 return {traceOnly:ctrl.viewer.backend==='canvas-trace',representation:ctrl.s.representation,sidechains:ctrl.s.sidechains,show:ctrl.s.show,hide:ctrl.s.hide,highlight:ctrl.s.focusColumns113?.length?ctrl.highlightForModel113?.(id)||'':ctrl.s.highlight,focusIsActive:!!ctrl.s.focusColumns113?.length,fade:ctrl.s.fade,fadeOthers:!!ctrl.s.fadeOthers,fadeOpacity:.15,preserveHighlightColor:true,color:ctrl.s.color,index:ctrl.rowIndex114?.get(id)||0,value:row[ctrl.s.color],low,high,...extra};
}
async function focusMesh115(ctrl,id){
 const options=await meshOptions115(ctrl,id),key=id+'|'+JSON.stringify(options);let mesh=ctrl.meshCache114?.get(key);if(!mesh){mesh=await ctrl.worker.build(await ctrl.packet(id),options);ctrl.meshCache114?.set(key,mesh);}return {...mesh,cell:0,displayOpacity114:1};
}
async function rebuildCube115(ctrl,structural,axisLayout=null,totalCount=structural.length){
 ctrl.largeGallery115?.hide();ctrl.restoreGalleryViewport115();ctrl.viewer.galleryWindow114=false;ctrl.viewer.mode='gallery';$('layerControls').hidden=!!axisLayout;$('emptyView').hidden=structural.length>0;
 if(!structural.length){ctrl.viewer.setOverview(null,[]);ctrl.viewer.clearModels();$('viewNote').textContent=axisLayout?.error||'No structures have values for all selected X/Y/Z axes.';return;}
 const rows=structural.slice(0,125).map(r=>({...r,...ctrl.extra.get(r.id),identity_index142:(ctrl.rowIndex114?.get(r.id)??ctrl.rows.findIndex(x=>x.id===r.id))})),ids=rows.map(r=>r.id),body={ids,reference:ctrl.s.reference,fit:ctrl.s.fit,mode:ctrl.s.mapping,align:ctrl.s.align};
 const resp=await api('/api/overview',body,{raw:true,signal:ctrl.signal}),buf=await resp.arrayBuffer();if(ctrl.closed)return;ctrl.viewer.setOverview(buf,rows,ctrl.s.color,axisLayout);ctrl.viewer.focus=ctrl.s.focus;ctrl.viewer.setSelection(ctrl.selected);
 if(!axisLayout){const c=Math.ceil(Math.cbrt(rows.length));$('layerMin').max=$('layerMax').max=String(Math.max(0,c-1));$('layerMin').value=String(clamp(ctrl.viewer.layers?.[0]??0,0,c-1));$('layerMax').value=String(clamp(ctrl.viewer.layers?.[1]??c-1,0,c-1));ctrl.viewer.layers=[+$('layerMin').value,+$('layerMax').value];}
 if(ctrl.s.focus&&ids.includes(ctrl.s.focus)){ctrl.viewer.setModels([await focusMesh115(ctrl,ctrl.s.focus)],'gallery');ctrl.viewer.focus=ctrl.s.focus;}else ctrl.viewer.clearModels();
 ctrl.viewer.request();if(axisLayout){const k=axisLayout.keys.map(x=>esc(x));$('viewNote').textContent=`XYZ ${rows.length.toLocaleString()} / ${totalCount.toLocaleString()} structures · X=${k[0]} · Y=${k[1]} · Z=${k[2]}. Drag to rotate; wheel to zoom; change axes without recomputing.`;$('resourceStatus').textContent=`XYZ ${rows.length} traces / RENDER ${(ctrl.viewer.bytes()/1048576).toFixed(1)} MiB`;}else{$('viewNote').textContent=`Cube ${rows.length} / ${totalCount} structures (up to 5 × 5 × 5). Click a trace to promote full structure detail.`;$('resourceStatus').textContent=`CUBE ${rows.length} traces / RENDER ${(ctrl.viewer.bytes()/1048576).toFixed(1)} MiB`;}
}
async function rebuildSphere115(ctrl,structural,axisLayout=null,totalCount=structural.length){
 ctrl.viewer.setOverview(null,[]);$('layerControls').hidden=true;$('emptyView').hidden=structural.length>0;ctrl.largeGallery115.show();const rows=structural.map(r=>({...r,...ctrl.extra.get(r.id),identity_index142:(ctrl.rowIndex114?.get(r.id)??ctrl.rows.findIndex(x=>x.id===r.id))})),focus=ctrl.s.focus&&rows.some(r=>r.id===ctrl.s.focus)&&ctrl.byId.get(ctrl.s.focus)?.atoms>0?ctrl.s.focus:null;ctrl.largeGallery115.set(rows,ctrl.s.color,focus,axisLayout);
 if(focus){ctrl.setGalleryViewportFocus115(true);ctrl.viewer.galleryWindow114=true;ctrl.viewer.setModels([await focusMesh115(ctrl,focus)],'split');ctrl.viewer.focus=focus;ctrl.viewer.setSelection(ctrl.selected);}else{ctrl.setGalleryViewportFocus115(false);ctrl.viewer.clearModels();}
 if(axisLayout){const k=axisLayout.keys.map(x=>esc(x));$('viewNote').textContent=`Analysis space ${rows.length.toLocaleString()} / ${totalCount.toLocaleString()} structures · X=${k[0]} · Y=${k[1]} · Z=${k[2]}. Drag to rotate; wheel to zoom; click any point for molecular detail.`;$('resourceStatus').textContent=`DATA SPACE ${rows.length.toLocaleString()} points / detail ${(ctrl.viewer.bytes()/1048576).toFixed(1)} MiB`;}else{$('viewNote').textContent=`Structure cloud ${rows.length.toLocaleString()} structures. Lightweight points remain interactive; click one to inspect its structure at right.`;$('resourceStatus').textContent=`CLOUD ${rows.length.toLocaleString()} markers / detail ${(ctrl.viewer.bytes()/1048576).toFixed(1)} MiB`;}
}
export function enhanceShowGUN115(ctrl){
 const viewport=ctrl.root.querySelector('.viewport'),canvas=$('glCanvas'),labels=$('labels');ctrl.s.largeGalleryFocus115??=null;
 ctrl.largeGallery115=new SphereGallery115(ctrl,viewport);ctrl.largeGallery115.hide();
 const baseCanvasStyle={position:canvas.style.position,left:canvas.style.left,right:canvas.style.right,width:canvas.style.width,height:canvas.style.height};
 const baseLabelStyle={left:labels.style.left,right:labels.style.right,width:labels.style.width};
 ctrl.restoreGalleryViewport115=()=>{canvas.classList.remove('detail-right115');labels.classList.remove('detail-right115');Object.assign(canvas.style,baseCanvasStyle);Object.assign(labels.style,baseLabelStyle);};
 ctrl.setGalleryViewportFocus115=on=>{if(on){canvas.classList.add('detail-right115');labels.classList.add('detail-right115');Object.assign(canvas.style,{position:'absolute',left:'50%',right:'0',width:'50%',height:'100%'});Object.assign(labels.style,{left:'50%',right:'0',width:'50%'});}else{ctrl.restoreGalleryViewport115();}requestAnimationFrame(()=>ctrl.viewer.request());};
 ctrl.focusSphere115=async id=>{if(!ctrl.byId.has(id))return;ctrl.s.focus=id;ctrl.s.largeGalleryFocus115=id;ctrl.s.drawingHidden=false;ctrl.viewer.focus=id;ctrl.renderList();ctrl.refreshPlot();if(ctrl.rows.length<=125||ctrl.s.sequenceActive)await ctrl.sequence(id);await ctrl.rebuild(false);ctrl.changed();};
 const oldPick115=ctrl.pick.bind(ctrl);ctrl.pick=async(id,toggle=false,residue=null)=>{if(!ctrl.s.sequenceActive&&ctrl.s.mode==='gallery'&&ctrl.filtered.filter(r=>r.atoms>0).length>125&&residue===null){if(toggle){ctrl.selected.has(id)?ctrl.selected.delete(id):ctrl.selected.add(id);ctrl.viewer.setSelection(ctrl.selected);}await ctrl.focusSphere115(id);return;}return oldPick115(id,toggle,residue);};

 // Replace the 1.0.14 windowed Gallery only. Overlay / Compare / Sequence still use the mature renderer.
 const oldRebuild=ctrl.rebuild.bind(ctrl);ctrl.rebuild=async(...args)=>{if(ctrl.closed)return;if(ctrl.s.sequenceActive||ctrl.s.mode!=='gallery'){ctrl.largeGallery115.hide();ctrl.restoreGalleryViewport115();ctrl.refreshGalleryAxisUI117?.();return oldRebuild(...args);}ctrl.readControls();ctrl.refreshGalleryAxisUI117?.();const allStructural=ctrl.filtered.filter(r=>r.atoms>0);if(ctrl.s.drawingHidden||!allStructural.length){ctrl.largeGallery115.hide();ctrl.restoreGalleryViewport115();ctrl.viewer.setOverview(null,[]);ctrl.viewer.clearModels();$('emptyView').hidden=false;return;}const axisLayout=ctrl.galleryAxisSpec117?.(allStructural)||null,structural=axisLayout?axisLayout.rows:allStructural,totalCount=allStructural.length;if(axisLayout&&!axisLayout.valid){ctrl.largeGallery115.hide();ctrl.restoreGalleryViewport115();ctrl.viewer.setOverview(null,[]);ctrl.viewer.clearModels();$('layerControls').hidden=true;$('emptyView').hidden=false;$('viewNote').textContent=axisLayout.error||'No structures have values for the selected XYZ axes.';$('resourceStatus').textContent='XYZ 0 / '+totalCount.toLocaleString();ctrl.changed();return;}try{const axis=!!axisLayout,large=structural.length>125;ctrl.setLoadProgress114?.({phase:'view',fraction:null,detail:axis?'Preparing analysis data space':(large?'Preparing structure cloud':'Preparing molecular gallery')},true);if(axis)await rebuildSphere115(ctrl,structural,axisLayout,totalCount);else if(structural.length<=125)await rebuildCube115(ctrl,structural,null,totalCount);else await rebuildSphere115(ctrl,structural,null,totalCount);}finally{ctrl.setLoadProgress114?.({phase:'done',fraction:1,detail:'Gallery ready'},true);}ctrl.updateCompareBands115?.();ctrl.changed();};

 // Old slider navigation is not useful in the new Gallery. Keep it only as a compatibility node and hide it.
 const oldGalleryNav=$('galleryNav114');if(oldGalleryNav)oldGalleryNav.hidden=true;const oldUpdate=ctrl.updateGallery114;ctrl.updateGallery114=()=>{if(oldGalleryNav)oldGalleryNav.hidden=true;};

 // Compare: put picked sequence information as a band inside each structure viewport.
 const legacy=$('comparePicked114');if(legacy)legacy.hidden=true;const bands=node('div','compare-bands115');bands.id='compareBands115';viewport.append(bands);
 ctrl.updateCompareBands115=()=>{const cols=ctrl.s.focusColumns113||[],active=!ctrl.s.sequenceActive&&ctrl.s.mode==='split'&&cols.length&&ctrl.viewer.models.length;if(!active){bands.replaceChildren();bands.hidden=true;return;}bands.hidden=false;requestAnimationFrame(()=>{if(ctrl.closed||ctrl.s.mode!=='split')return;bands.replaceChildren();for(const m of ctrl.viewer.models){const vp=m.viewport;if(!vp)continue;const row=ctrl.sequenceRowMap113?.get(m.meta.id),band=node('div','compare-band115');const seq=cols.map(j=>{const aa=String(row?.sequence?.[j]||'-').slice(0,1)||'-';return `<span><b>${esc(aa)}</b></span>`}).join('');band.innerHTML=`<strong>${esc(m.meta.name)}</strong><div>${seq}</div>`;Object.assign(band.style,{left:vp[0]+'px',top:(vp[1]+vp[3]-42)+'px',width:vp[2]+'px'});bands.append(band);}});};
 const prevCompare=ctrl.updateComparePicked114;ctrl.updateComparePicked114=()=>{if(legacy)legacy.hidden=true;prevCompare?.();if(legacy)legacy.hidden=true;ctrl.updateCompareBands115();};
 const prevFocus=ctrl.focusColumns113;ctrl.focusColumns113=(cols,final)=>{prevFocus(cols,final);ctrl.updateCompareBands115();};
 window.addEventListener('resize',()=>ctrl.updateCompareBands115(),{signal:ctrl.signal,passive:true});

 // Large imports: do not eagerly build sequence alignment / grids until the user opens Sequence.
 ctrl.deferSequence115=()=>ctrl.rows.length>125&&!ctrl.s.sequenceActive;

 ctrl.onDispose(()=>{ctrl.largeGallery115?.dispose();ctrl.restoreGalleryViewport115()});
}
