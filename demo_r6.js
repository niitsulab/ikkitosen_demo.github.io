/* r6: prediction-condition source for Compare/Overlay, condition filter, analysis dock side, snapshot name. */
(()=>{'use strict';
const C=()=>window.IKKI?.controller,R5=()=>window.DEMO_R5;
const el=(t,p={},x)=>{const e=document.createElement(t);Object.assign(e,p);if(x!=null)e.textContent=x;return e};
const COND={O:'Open-template',C:'Closed-template',U:'No-template'};
const cond=(c,id)=>{const m=/_([OCU])$/.exec(c.byId.get(id)?.name||'');return m?m[1]:null};
function index(c){if(c.__r6idx?.n===c.rows.length)return c.__r6idx;const bySeq=new Map(),order=[];for(const r of c.rows){const k=R5().groupKey(c,r.id);if(!bySeq.has(k))bySeq.set(k,[]);bySeq.get(k).push(r.id)}c.__r6idx={n:c.rows.length,bySeq};return c.__r6idx}
const mask=c=>c.s.demoCond??={O:true,C:true,U:true};
// structure ids to draw in Compare/Overlay (hook called from showgun114 rebuild)
function visible(c,ids){if(c.s.demoSrc!=='cond')return ids;const base=[...c.selected];if(!base.length&&c.s.focus)base.push(c.s.focus);const ix=index(c),m=mask(c),keys=[];for(const id of base){const k=R5().groupKey(c,id);if(!keys.includes(k))keys.push(k)}
 const out=[];for(const k of keys)for(const id of ix.bySeq.get(k)||[])if(m[cond(c,id)]&&c.byId.get(id)?.atoms>0)out.push(id);c.__r6n={seqs:keys.length,vis:out.length,picked:c.selected.size};return out}
function note(c){const n=document.getElementById('demoSrcNote');if(!n)return;const k=c.__r6n,cap=k&&k.vis>12;n.textContent=c.s.demoSrc==='cond'?(k?k.vis+' structures from '+k.seqs+' sequence(s)'+(cap?' (first 12 drawn, existing display limit)':'')+' · '+k.picked+' model(s) picked':'Pick or focus a sequence'):(c.selected.size+' picked model(s) shown')}
function bar(c){const w=el('div',{id:'demoSrcBar',className:'demo-r6-bar'});const sel=el('select',{id:'demoSrc',title:'Which structures Compare / Overlay draw'});sel.append(new Option('Picked models','picked'),new Option('Same sequence / prediction conditions','cond'));sel.value=c.s.demoSrc||'picked';
 const boxes=Object.keys(COND).map(k=>{const l=el('label',{className:'inline',title:COND[k]+' (AF3 input condition, not the predicted state)'}),i=el('input',{type:'checkbox'});i.checked=mask(c)[k];i.dataset.k=k;i.onchange=()=>{mask(c)[k]=i.checked;redraw(c)};l.append(i,' '+k);return l});
 const all=el('button',{type:'button'},'All'),none=el('button',{type:'button'},'Clear');const set=v=>{for(const k in COND)mask(c)[k]=v;w.querySelectorAll('input[data-k]').forEach(i=>i.checked=v);redraw(c)};all.onclick=()=>set(true);none.onclick=()=>set(false);
 sel.onchange=()=>{c.s.demoSrc=sel.value;boxes.forEach(b=>b.hidden=false);redraw(c)};
 const dock=el('button',{type:'button',id:'demoDock',title:'Move the Analysis window'},'Analysis dock: '+(c.s.demoDock==='right'?'right':'bottom'));dock.onclick=()=>{c.s.demoDock=c.s.demoDock==='right'?'bottom':'right';dock.textContent='Analysis dock: '+c.s.demoDock;applyDock(c)};
 w.append(el('strong',{},'Structure source'),sel,el('span',{},'Prediction condition'),...boxes,all,none,el('span',{id:'demoSrcNote',className:'note'}),dock);return w}
function redraw(c){c.s.demoSrc=document.getElementById('demoSrc')?.value||c.s.demoSrc;(c.rebuild?c.rebuild():c.changed?.());note(c)}
function applyDock(c){const ce=c.root.querySelector('.center'),dk=ce?.querySelector('.analysis-dock121');if(!ce||!dk)return;let w=ce.querySelector(':scope>.demo-main');const right=c.s.demoDock==='right';
 if(right&&!w){w=el('div',{className:'demo-main'});for(const k of [...ce.children])if(k!==dk)w.append(k);ce.prepend(w);ce.classList.add('demo-dock-right')}
 else if(!right&&w){for(const k of [...w.children])ce.insertBefore(k,dk);w.remove();ce.classList.remove('demo-dock-right')}
 window.dispatchEvent(new Event('resize'))}
// condition filter for the model list (does not touch picks)
function filterUI(c){const pf=c.root.querySelector('#pickFiltered');if(!pf||document.getElementById('demoCondFilter'))return;const w=el('div',{id:'demoCondFilter',className:'demo-r6-bar'});w.append(el('strong',{},'Prediction condition'));
 for(const k in COND){const l=el('label',{className:'inline',title:COND[k]}),i=el('input',{type:'checkbox'});i.checked=(c.s.demoListCond??={O:true,C:true,U:true})[k];i.onchange=()=>{c.s.demoListCond[k]=i.checked;c.applyFilters()};l.append(i,' '+k+' '+COND[k].split('-')[0]);w.append(l)}
 const a=el('button',{type:'button'},'Select all'),n=el('button',{type:'button'},'Clear');const set=v=>{for(const k in COND)c.s.demoListCond[k]=v;w.querySelectorAll('input').forEach(i=>i.checked=v);c.applyFilters()};a.onclick=()=>set(true);n.onclick=()=>set(false);w.append(a,n);
 (pf.closest('.section,section,div')||pf.parentElement).insertAdjacentElement('afterend',w);
 const old=c.applyFilters.bind(c);c.applyFilters=async(...a)=>{const r=await old(...a);const m=c.s.demoListCond;if(m&&!(m.O&&m.C&&m.U)){c.filtered=c.filtered.filter(x=>m[cond(c,x.id)]??true);c.renderList?.()}return r};}
function snapUI(c){const b=c.root.querySelector('#snapshot');if(!b||document.getElementById('demoSnapName'))return;const i=el('input',{id:'demoSnapName',type:'text',placeholder:'Snapshot name (optional)',maxLength:80,title:'File name without extension'});i.value=c.s.demoSnapName||'';i.oninput=()=>c.s.demoSnapName=i.value;b.insertAdjacentElement('beforebegin',i)}
window.DEMO_R6={snapName:(def='ShowGN_snapshot.png')=>{const v=(C()?.s?.demoSnapName||'').trim().replace(/[^\w.\- ]+/g,'_').replace(/\.png$/i,'').slice(0,80);return v?v+'.png':def}};
function install(c){if(c.__demoR6||!c.renderList||!R5()||!c.root.querySelector('.viewport'))return;c.__demoR6=true;c.demoVisible=ids=>visible(c,ids);
 const vp=c.root.querySelector('.viewport');vp.parentElement.insertBefore(bar(c),vp);filterUI(c);snapUI(c);note(c);
 const old=c.rebuild?c.rebuild.bind(c):null;setInterval(()=>note(c),1000)}
setInterval(()=>{const c=C();if(window.IKKI?.module==='showgun'&&c&&!c.closed)install(c)},700);
})();