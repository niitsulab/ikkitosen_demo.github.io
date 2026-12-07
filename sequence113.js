import {paletteColor132} from './palettes132.js';
import {paintCell,AA_PAGE,ensureReadable,effectiveBackground,rgbCss} from './core/contrast.js';
import {SequenceCanvas126} from './sequence_canvas126.js';
/* All-sequence view. Sticky Ref / Consensus. Global score sort is the default.
   Visible cells are virtualized; sorting is cached until data or controls change. */
import {esc} from './common.js';
import {heatColor,heatValue,heatModes,residueKey,sequenceSortValue} from './sequence110.js';
export const GLOBAL_SORTS={name:'Name',mean_plddt:'Mean pLDDT',ranking_score:'Ranking score',rmsd:'RMSD',fit_rmsd:'Fit RMSD',consensus_distance:'Distance from Consensus',reference_distance:'Distance from Ref'};
export function sortValue113(data,row,sort={}){
 const global=sort.scope!=='local',key=sort.variable||(global?'mean_plddt':'probability');
 return global?(key==='name'?row.name:row.metrics?.[key]??row[key]??null):Number.isInteger(sort.position)?sequenceSortValue(data,row,sort.position,key,sort.heatMode||'rank'):null;
}
export function formatSortValue114(value){
 if(value==null||typeof value==='number'&&!Number.isFinite(value))return 'N/A';
 if(typeof value!=='number')return String(value);
 return Number.isInteger(value)?String(value):value.toFixed(3).replace(/0+$/,'').replace(/\.$/,'');
}
export function sortRows113(data,selectedIds=new Set(),sort={}){
 const selected=selectedIds instanceof Set?selectedIds:new Set(selectedIds||[]),global=sort.scope!=='local',key=sort.variable||(global?'mean_plddt':'probability'),j=sort.position;
 const lowerFirst=key==='name'||key==='rank'||key.includes('distance')||key.toLowerCase().includes('rmsd');
 const direction=sort.direction==='asc'?1:sort.direction==='desc'?-1:sort.direction==='reverse'?(lowerFirst?-1:1):(lowerFirst?1:-1);
 const value=row=>sortValue113(data,row,sort);
 const rows=(data.rows||[]).map((r,i)=>({r,i,v:value(r)}));
 rows.sort((a,b)=>{const sa=selected.has(a.r.id),sb=selected.has(b.r.id);if(sa!==sb)return sa?-1:1;
  const missing=x=>x==null||(typeof x==='number'&&!Number.isFinite(x));if(missing(a.v)!==missing(b.v))return missing(a.v)?1:-1;
  let cmp=0;if(!missing(a.v))cmp=typeof a.v==='number'&&typeof b.v==='number'?a.v-b.v:collator126.compare(String(a.v),String(b.v));
  return cmp*direction||collator126.compare(a.r.name,b.r.name)||a.i-b.i;});
 return rows.map(x=>x.r);
}
const collator126=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const make=(tag,cls)=>{const e=document.createElement(tag);e.className=cls;return e};
export class SequenceGrid113 {
 nameText(row){const m=/^([0-9a-f]{20})_([OCU])$/.exec(row.name||'');return m?`${m[2]} | ${m[1]}`:row.name;}
 scoreText(row){const key=this.sort.variable||(this.sort.scope==='local'?'probability':'mean_plddt'),label=this.sort.scope==='local'?`${key} @${(this.sort.position??0)+1}`:GLOBAL_SORTS[key]||key;const v=sortValue113(this.data,row,{...this.sort,heatMode:this.mode});if(key==='name'||v==null||(typeof v==='number'&&!Number.isFinite(v))){const p=row.metrics?.mean_plddt??row.mean_plddt;return Number.isFinite(p)?`pLDDT ${p.toFixed(2)}${key==='name'?'':' | '+label+' unavailable'}`:`${label} unavailable`;}return `${label}: ${formatSortValue114(v)}`;}

 constructor(host,{onModel,getSelected,getFocused,onFocus,onSortPosition,signal}){
  Object.assign(this,{host,onModel,getSelected,getFocused,onFocus,onSortPosition,signal});
  this.scale=24;this.nameWidth=132;this.mode='rank';this.sort={scope:'global',variable:'mean_plddt',direction:'preferred',position:null};this.anchor=null;this.drag=null;this.data=null;this.cacheKey='';this.views=new Map();
  host.classList.add('sequence-v110','frozen-grid114');
  // Native scrollbars control a spacer, not the fixed panes. Names and pinned
  // Ref/Consensus rows therefore never travel and snap back during scrolling.
  this.frame=make('div','sequence-matrix110 matrix113');this.frame.tabIndex=0;this.frame.setAttribute('aria-label','Sequence table scroll area');
  this.spacer=make('div','matrix-spacer113');this.frame.append(this.spacer);
  this.layer=make('div','matrix-screen114');this.pins=make('div','matrix-pins114');this.body=make('div','matrix-body114');this.layer.append(this.body,this.pins);host.replaceChildren(this.frame,this.layer);
  this.frame.addEventListener('scroll',()=>{if(!this.pending)this.pending=requestAnimationFrame(()=>{this.pending=0;this.draw();});},{signal,passive:true});
  // Capture wheel input across the whole Sequence pane (including the fixed
  // Ref/Consensus/name layers).  The previous handler lived only on the
  // overlay layer, so some browsers scrolled the hidden native frame at 1x.
  // A single capture handler keeps vertical navigation responsive for thousands
  // of rows without rebuilding rows outside the virtual viewport.
  host.addEventListener('wheel',e=>{e.preventDefault();const mul=e.deltaMode===1?24:e.deltaMode===2?this.frame.clientHeight:1;this.frame.scrollLeft+=mul*(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX);if(!e.shiftKey)this.frame.scrollTop+=mul*e.deltaY*3.0;},{signal,passive:false,capture:true});
  this.ro=new ResizeObserver(()=>this.draw());this.ro.observe(this.frame);
  host.addEventListener('pointerdown',e=>{const c=e.target.closest('[data-focus-col113]');if(e.button!==0||!c)return;e.preventDefault();const j=+c.dataset.focusCol113,base=new Set(this.getFocused()||[]);this.drag={base,start:e.shiftKey&&this.anchor!==null?this.anchor:j,remove:!e.shiftKey&&base.has(j)};this.anchor=j;host.setPointerCapture?.(e.pointerId);this.through(j);},{signal});
  host.addEventListener('pointermove',e=>{if(!this.drag)return;const c=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-focus-col113]');if(c&&host.contains(c))this.through(+c.dataset.focusCol113);},{signal});
  host.addEventListener('click',e=>{if(e.detail!==0)return;const c=e.target.closest('[data-focus-col113]');if(!c)return;const j=+c.dataset.focusCol113,set=new Set(this.getFocused()||[]);set.has(j)?set.delete(j):set.add(j);this.onFocus([...set],true);this.draw();},{signal});
  const end=()=>{if(!this.drag)return;this.drag=null;this.onFocus([...(this.getFocused()||[])],true);};host.addEventListener('pointerup',end,{signal});host.addEventListener('pointercancel',end,{signal});
  signal?.addEventListener('abort',()=>this.dispose(),{once:true});
 }
 through(j){const next=new Set(this.drag.base);for(let k=Math.min(this.drag.start,j);k<=Math.max(this.drag.start,j);k++)this.drag.remove?next.delete(k):next.add(k);this.onFocus([...next].sort((a,b)=>a-b),false);}
 set(data,mode='rank',scale=24,sort=null){this.data=data;this.mode=mode;this.scale=scale;if(sort)this.sort={...this.sort,...sort};this.invalidate();const n=1+(data.pinned_rows?.length||0);this.spacer.style.width=(this.nameWidth+data.columns.length*scale)+'px';this.spacer.style.height=((data.rows.length+n)*40)+'px';this.draw();}
 setSort(sort){this.sort={...this.sort,...sort};this.invalidate();this.draw();}
 invalidate(){this.ordered=null;this.cacheKey='';}
 order(){const selected=new Set(this.getSelected()||[]),key=[...selected].join(',')+'|'+JSON.stringify(this.sort)+'|'+this.mode;if(!this.ordered||key!==this.cacheKey){this.ordered=sortRows113(this.data,selected,{...this.sort,heatMode:this.mode});this.cacheKey=key;}return this.ordered;}
 paint(row,j,pinned=false,alpha=1){const a=row.sequence?.[j]||'-',spec=heatModes[this.mode]||heatModes.rank;let val=heatValue(this.data,row,j,this.mode);if(pinned&&['tm','plddt'].includes(this.mode))val=null;let t=Number.isFinite(val)?(val-spec.min)/(spec.max-spec.min):0;if(this.mode==='rank')t=1-t;const diffMode=['consensus_diff','ref_diff'].includes(this.mode),rgb=Number.isFinite(val)?(diffMode?(val>=.5?paletteColor132(.8,this.palette132||'aurora'):paletteColor132(.05,this.palette132||'aurora')):paletteColor132(t,this.palette132||'aurora',['charge','hydropathy'].includes(this.mode))):[49,63,80];const page=document.body?.dataset.theme==='light'?AA_PAGE.light:AA_PAGE.dark,cell=paintCell(rgb,{page,alpha,prefer:[[17,33,51],[243,247,252]]});return {a,val,spec,rgb:cell.fill,color:cell.text,ratio:cell.ratio};}
 view(key,row,kind){
  let view=this.views.get(key);if(view)return view;
  const element=make('div','matrix-row110'),name=make(kind==='data'?'button':'div','matrix-name110');
  element.dataset.rowType=kind;element.dataset.modelId=row?.id||'';element.append(name);name.style.width=this.nameWidth+'px';
  view={element,name,cells:new Map()};this.views.set(key,view);
  if(kind==='data'){
   name.type='button';name.classList.add('input-name114');const title=make('span','input-name-text114'),score=make('output','sort-score114');name.append(title,score);Object.assign(view,{title,score});name.onclick=()=>this.onModel(row.id,'toggle');
  }else if(kind!=='header'){
   const title=make('strong','pin-label113'),score=make('span','pin-name113');name.append(title,score);Object.assign(view,{title,score});
  }
  (kind==='data'?this.body:this.pins).append(element);return view;
 }
 draw(){
  if(!this.data||this.disposed)return;if(this.data.rows.length>=1000){this.fast126??=new SequenceCanvas126(this);this.fast126.draw();return;}this.fast126?.hide();const d=this.data,f=this.frame,s=this.scale,nw=this.nameWidth,width=f.clientWidth,height=f.clientHeight;
  if(width<1||height<1)return;this.layer.style.width=width+'px';this.layer.style.height=height+'px';
  const pins=d.pinned_rows||[],band=(1+pins.length)*40,ordered=this.order(),selected=new Set(this.getSelected()||[]),focused=new Set(this.getFocused()||[]),left=Math.max(0,Math.floor(f.scrollLeft/s)-1),right=Math.min(d.columns.length,Math.ceil((f.scrollLeft+Math.max(0,width-nw))/s)+1),first=Math.max(0,Math.floor(f.scrollTop/40)-1),last=Math.min(ordered.length,first+Math.ceil(Math.max(0,height-band)/40)+3),used=new Set();
  this.body.style.top=band+'px';this.pins.style.height=band+'px';let bodyIndex=0,pinIndex=0;
  const drawRow=(key,row,kind,y)=>{
   used.add(key);const v=this.view(key,row,kind),e=v.element,header=kind==='header',pinned=kind!=='data',isSel=selected.has(row?.id),muted=!pinned&&selected.size&&!isSel;
   const parent=kind==='data'?this.body:this.pins,index=kind==='data'?bodyIndex++:pinIndex++;if(parent.children[index]!==e)parent.insertBefore(e,parent.children[index]||null);
   e.className='matrix-row110'+(header?' matrix-header110':pinned?' matrix-pin113':isSel?' model-selected110':muted?' model-muted110':'');e.style.top=y+'px';e.style.width=width+'px';v.name.style.left='0px';
   const sortKey=this.sort.variable||'mean_plddt',label=GLOBAL_SORTS[sortKey]||sortKey;
   if(header){v.name.textContent='Input data  /  '+label;v.name.title='Click a data name to select or unselect. Score is the active sort key.';}
   else if(pinned){v.title.textContent=row.label||row.name;v.score.textContent=kind==='reference'?row.name:`${d.analysis_count??d.rows.length} unique sequences`;v.name.title=row.name;}
   else{const idRgb=this.modelColor133?.(row.id),idCss=Array.isArray(idRgb)?rgbCss(ensureReadable(idRgb,effectiveBackground(v.name,AA_PAGE[document.body?.dataset.theme==='light'?'light':'dark']))):'';v.name.style.color=idCss;v.title.style.color=idCss;v.title.textContent=this.nameText(row);const value=sortValue113(d,row,{...this.sort,heatMode:this.mode});v.score.textContent=this.scoreText(row);v.score.title=v.score.textContent;v.score.dataset.value=value==null?'':String(value);v.name.title=`${row.name}\n${label}${this.sort.scope==='local'?' at column '+(this.sort.position+1):''}: ${formatSortValue114(value)}\nClick to ${isSel?'unselect':'select'}`;v.name.setAttribute('aria-pressed',String(isSel));v.name.classList.toggle('selected',isSel);}
   for(const [j,b]of v.cells)if(j<left||j>=right){b.remove();v.cells.delete(j);}
   for(let j=left;j<right;j++){
    let b=v.cells.get(j);if(!b){b=make('button','matrix-cell110');b.type='button';v.cells.set(j,b);e.append(b);if(header)b.onclick=()=>this.onSortPosition(j,d.columns[j]);else{b.dataset.focusCol113=j;b.dataset.col110=j;b.dataset.row110=row.id;}}
    b.style.left=(nw+j*s-f.scrollLeft)+'px';b.style.width=s+'px';
    if(header){const r=d.columns[j];b.className='matrix-cell110 ref-pos110'+(this.sort.scope==='local'&&this.sort.position===j?' sort-active110':'');b.textContent=String(r.auth);b.title=`Column ${j+1} / ${residueKey(r)}. Click for local sort. Use Consensus to focus residues.`;}
    else{const p=this.paint(row,j,pinned,focused.size&&!focused.has(j)?.2:1);b.className='matrix-cell110'+(focused.has(j)?' picked':'');b.textContent=p.a;b.style.backgroundColor=`rgb(${p.rgb.join(',')})`;b.style.color=p.color;b.style.opacity='1';b.title=`${row.name}\nColumn ${j+1} / ${residueKey(d.columns[j])} / ${p.a}\n${p.spec.name}: ${Number.isFinite(p.val)?p.val.toFixed(2):'N/A'} ${p.spec.unit}\nClick / Shift / drag to focus residue columns.`;b.setAttribute('aria-pressed',focused.has(j));}
   }
  };
  for(let i=first;i<last;i++)drawRow('data:'+ordered[i].id,ordered[i],'data',i*40-f.scrollTop);
  drawRow('header',null,'header',0);pins.forEach((r,i)=>drawRow('pin:'+r.id,r,r.kind,(i+1)*40));
  for(const [key,v]of this.views)if(!used.has(key)){v.element.remove();this.views.delete(key);}
  f.dataset.total=ordered.length;f.dataset.visibleStart=first;f.dataset.visibleEnd=last;
 }
 captureCanvas132(alpha=false){
  if(this.data?.rows.length>=1000){this.draw();this.fast126.draw(alpha);return this.fast126.canvas;}
  this.draw();const dpr=Math.min(devicePixelRatio||1,2),rect=this.layer.getBoundingClientRect(),width=Math.max(1,Math.round(rect.width)),height=Math.max(1,Math.round(rect.height)),legendHeight=64,c=document.createElement('canvas');c.width=width*dpr;c.height=(height+legendHeight)*dpr;const g=c.getContext('2d');g.scale(dpr,dpr);
  const bodyStyle=getComputedStyle(document.body),bg=bodyStyle.getPropertyValue('--bg')||'#080e17',fg=bodyStyle.getPropertyValue('--fg')||'#dce5f1',panel=bodyStyle.getPropertyValue('--panel')||'#101a28',nw=this.nameWidth;if(!alpha){g.fillStyle=bg;g.fillRect(0,0,width,height+legendHeight);}
  const spec=heatModes[this.mode]||heatModes.rank;g.fillStyle=fg;g.font='12px sans-serif';g.fillText(`Sequence | ${spec.name} | ${this.data.rows.length} loaded / ${this.data.analysis_count??this.data.rows.length} in analysis`,10,18);const barW=Math.max(1,Math.min(270,width-160));for(let x=0;x<barW;x++){g.fillStyle=`rgb(${heatColor(this.mode==='rank'?1-x/barW:x/barW,['charge','hydropathy'].includes(this.mode))})`;g.fillRect(10+x,29,1,10);}g.fillStyle=fg;g.font='10px sans-serif';g.fillText(String(spec.min),10,53);g.fillText(`${spec.max} ${spec.unit}`,barW-5,53);
  g.save();g.translate(0,legendHeight);g.beginPath();g.rect(0,0,width,height);g.clip();const band=(1+(this.data.pinned_rows?.length||0))*40;
  const drawRow=row=>{const rr=row.getBoundingClientRect(),top=rr.top-rect.top,opacity=Number(getComputedStyle(row).opacity),data=row.dataset.rowType==='data';g.save();if(data){g.beginPath();g.rect(0,band,width,height-band);g.clip();}g.globalAlpha=opacity;if(!data){g.fillStyle=panel;g.fillRect(0,top,width,40);}for(const cell of row.querySelectorAll('.matrix-cell110')){const r=cell.getBoundingClientRect(),st=getComputedStyle(cell),x=r.left-rect.left,y=r.top-rect.top;if(x+r.width<nw||x>width)continue;g.save();g.beginPath();g.rect(nw,top,width-nw,40);g.clip();g.globalAlpha=opacity*Number(st.opacity);g.fillStyle=st.backgroundColor;g.fillRect(x,y,r.width,r.height);g.fillStyle=st.color;g.font=cell.classList.contains('ref-pos110')?'10px monospace':'bold 12px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText(cell.textContent,x+r.width/2,y+r.height/2);if(cell.classList.contains('picked')){g.strokeStyle='#eee8ff';g.strokeRect(x+1,y+1,r.width-2,r.height-2);}g.restore();}
   g.globalAlpha=1;g.fillStyle=panel;g.fillRect(0,top,nw,40);const n=row.querySelector('.matrix-name110');g.save();g.beginPath();g.rect(3,top,nw-6,40);g.clip();g.globalAlpha=opacity;g.fillStyle=fg;g.font='11px sans-serif';g.textAlign='left';g.textBaseline='middle';const score=n?.querySelector('.sort-score114'),txt=n?.querySelector('.input-name-text114');if(txt){g.save();g.beginPath();g.rect(8,top,nw-84,40);g.clip();g.fillText(txt.textContent,8,top+20);g.restore();g.textAlign='right';g.fillText(score?.textContent||'',nw-9,top+20);}else g.fillText(n?.innerText||'',8,top+20);g.restore();g.restore();};
  [...this.body.querySelectorAll('[data-row-type="data"]')].forEach(drawRow);[...this.pins.querySelectorAll('.matrix-pin113')].forEach(drawRow);const head=this.pins.querySelector('[data-row-type="header"]');if(head)drawRow(head);g.restore();
  return c;
 }
 async snapshot(alpha=false){const c=this.captureCanvas132(alpha);return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Sequence snapshot timed out')),12000);c.toBlob(b=>{clearTimeout(timer);b?resolve(b):reject(Error('Sequence snapshot failed'));},'image/png')});}

 dispose(){this.disposed=true;cancelAnimationFrame(this.pending);this.ro?.disconnect();this.data=null;this.ordered=null;this.views.clear();this.host.replaceChildren();}
}
