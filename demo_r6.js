/* r6.1: structure variants (method-agnostic), unique-sequence list, export options, analysis dock, main/dock analysis routing.
   Works on top of the IkkiTosen v2.0.2 controller (window.IKKI.controller). */
(()=>{'use strict';
const C=()=>window.IKKI?.controller,R5=()=>window.DEMO_R5;
const el=(t,p={},...k)=>{const e=document.createElement(t);Object.assign(e,p);for(const x of k)if(x!=null)e.append(x);return e};
const STATE=['Open','Closed','Ambiguous','Out of range'];
/* ---------- adapter: one place that knows how this dataset encodes how a structure was obtained ---------- */
const AF3={O:['Open template','Open'],C:['Closed template','Closed'],U:['No template','None']};
function adaptAdk(c,id){const r=c.byId.get(id)||{},m=/^(.*?)(?:_([OCU]))?$/.exec(r.name||id);let k=r.condition_code;k=(k===0||k===1||k===2)?'OCU'[k]:(m&&m[2])||null;
 const plddt=Number.isFinite(r.mean_plddt)?r.mean_plddt:null,conf={};for(const key of ['mean_plddt','ptm','ranking_score','pae_interface'])if(Number.isFinite(r[key]))conf[key]=r[key];
 return {modelId:id,sequenceId:(m&&m[1])||r.name||id,sourceType:r.source_kind==='af3'||r.import_tool==='af3'?'Prediction':(r.source_kind||'Structure'),method:r.import_tool==='af3'?'AlphaFold 3':(r.import_tool||null),
  variantId:k,variantLabel:k?('AF3 — '+AF3[k][0]):null,order:k?'OCU'.indexOf(k):99,
  metadata:{tool:r.import_tool==='af3'?'AlphaFold 3':null,toolVersion:r.import_tool==='af3'?'2024.11':null,template:k?AF3[k][1]:null,seed:r.import_tool==='af3'?101:null,sample:r.import_tool==='af3'?1:null,experimentalMethod:null,frameTime:null,structuralState:STATE[r.predicted_state_code]??null,confidenceMetrics:conf},plddt};}
const adapt=(c,id)=>{const cache=c.__adapt??=new Map();let a=cache.get(id);if(!a){a=(window.DEMO_ADAPTER||adaptAdk)(c,id);cache.set(id,a)}return a};
const UNK='Unspecified';
const GROUPS=[['variant','Variant',a=>a.variantLabel],['method','Method / Tool',a=>a.method],['source','Source',a=>a.sourceType],['template','Template',a=>a.metadata.template],['seed','Seed / Sample',a=>a.metadata.seed==null&&a.metadata.sample==null?null:'seed '+(a.metadata.seed??'?')+' / sample '+(a.metadata.sample??'?')],['state','Structural state',a=>a.metadata.structuralState],['model','Individual models',a=>a.modelId]];
function groupValues(c,g,ids){const def=GROUPS.find(x=>x[0]===g)||GROUPS[0],map=new Map();for(const id of ids){const a=adapt(c,id),v=def[2](a)??UNK;const e=map.get(v)||{value:v,count:0,order:a.order,ex:a};e.count++;map.set(v,e)}return [...map.values()].sort((x,y)=>x.order-y.order||String(x.value).localeCompare(String(y.value)))}
function availableGroups(c){const ids=c.rows.map(r=>r.id),out=[];for(const g of GROUPS){if(g[0]==='model')continue;const vals=groupValues(c,g[0],ids);if(vals.length>1||(vals.length===1&&vals[0].value!==UNK&&false))out.push(g)}out.push(GROUPS.find(g=>g[0]==='model'));return out}
function index(c){const sz=c.sequenceRowMap113?.size||0;if(c.__r6idx?.n===c.rows.length&&c.__r6idx.sz===sz)return c.__r6idx;const bySeq=new Map();for(const r of c.rows){const k=R5().groupKey(c,r.id);if(!bySeq.has(k))bySeq.set(k,[]);bySeq.get(k).push(r.id)}for(const v of bySeq.values())v.sort((a,b)=>adapt(c,a).order-adapt(c,b).order);c.__r6idx={n:c.rows.length,sz,bySeq};return c.__r6idx}
const sel0=()=>({group:'variant',sel:null}),passes=(c,id,st)=>{if(!st||st.sel==null)return true;return st.sel.includes(groupValues(c,st.group,[id])[0].value)};
/* ---------- Compare / Overlay: which structures are drawn ---------- */
const PAGE=12;
function visible(c,ids){const m7=window.DEMO_R7;if(m7?.on())ids=ids.filter(id=>m7.modelOn(id));if(c.s.demoSrc!=='assoc')return ids;const base=[...c.selected];if(!base.length&&c.s.focus)base.push(c.s.focus);const ix=index(c),st=c.s.demoVar??=sel0(),keys=[];for(const id of base){const k=R5().groupKey(c,id);if(!keys.includes(k))keys.push(k)}
 const all=[];for(const k of keys)for(const id of ix.bySeq.get(k)||[])if(passes(c,id,st)&&c.byId.get(id)?.atoms>0&&(!m7?.on()||m7.modelOn(id)))all.push(id);const pages=Math.max(1,Math.ceil(all.length/PAGE));c.s.demoPage=Math.min(Math.max(0,c.s.demoPage|0),pages-1);
 c.__r6n={seqs:keys.length,total:all.length,vis:Math.min(PAGE,all.length-c.s.demoPage*PAGE),picked:c.selected.size,page:c.s.demoPage,pages};return all.slice(c.s.demoPage*PAGE,(c.s.demoPage+1)*PAGE)}
function note(c){const n=document.getElementById('demoSrcNote');if(!n)return;const k=c.__r6n,assoc=c.s.demoSrc==='assoc';
 n.textContent=assoc?(k?(k.pages>1?k.vis+' of '+k.total+' associated structures visible':k.total+' associated structure(s) visible')+' from '+k.seqs+' sequence(s) · '+k.picked+' model(s) picked':'Pick or focus a sequence'):(c.selected.size+' picked model(s) shown');
 const pg=document.getElementById('demoPager');if(pg){pg.hidden=!(assoc&&k&&k.pages>1);if(!pg.hidden){pg.querySelector('output').textContent=(k.page+1)+' / '+k.pages}}
 const vb=document.getElementById('demoVarBtn');if(vb){const st=c.s.demoVar??=sel0(),vals=groupValues(c,st.group,c.rows.map(r=>r.id));vb.textContent='Structure variants: '+(st.sel==null?vals.length:st.sel.length)+'/'+vals.length+' ▾';vb.disabled=false}}
function redraw(c){(c.rebuild?c.rebuild():c.changed?.());note(c)}
/* ---------- variants popover (shared by Compare/Overlay and the list filter) ---------- */
let pop=null;function closePop(){pop?.remove();pop=null}
function openPop(c,btn,key,onApply){closePop();const st=c.s[key]??=sel0(),groups=availableGroups(c);pop=el('div',{className:'demo-pop',role:'dialog'});pop.setAttribute('aria-label','Structure variants');
 const gs=el('select');for(const g of groups)gs.append(new Option(g[1],g[0]));gs.value=groups.some(g=>g[0]===st.group)?st.group:groups[0][0];const list=el('div',{className:'demo-pop-list'});let draft=new Set(st.sel);
 const draw=()=>{list.replaceChildren();const vals=groupValues(c,gs.value,c.rows.map(r=>r.id));if(gs.value!==st.group&&gs.dataset.touched)draft=new Set(vals.map(v=>v.value));else if(st.sel==null&&gs.value===st.group)draft=new Set(vals.map(v=>v.value));
  for(const v of vals){const l=el('label',{className:'inline'}),i=el('input',{type:'checkbox'});i.checked=draft.has(v.value);i.onchange=()=>i.checked?draft.add(v.value):draft.delete(v.value);const a=v.ex,m=a.metadata;const meta=[a.method&&('tool '+a.method+(m.toolVersion?' '+m.toolVersion:'')),m.template&&('template '+m.template),m.structuralState&&('state '+m.structuralState),a.plddt!=null&&'pLDDT available'].filter(Boolean).join(' · ');
   l.append(i,' '+v.value+' ',el('small',{className:'note'},'('+v.count+' models)'+(gs.value==='model'?'':meta?' · e.g. '+meta:'')));list.append(l)}};
 gs.onchange=()=>{gs.dataset.touched='1';draft=null;draw()};draw();
 const all=el('button',{type:'button'},'Select all'),none=el('button',{type:'button'},'Clear'),ok=el('button',{type:'button',className:'primary'},'Apply'),cancel=el('button',{type:'button'},'Cancel');
 all.onclick=()=>{draft=new Set(groupValues(c,gs.value,c.rows.map(r=>r.id)).map(v=>v.value));draw()};none.onclick=()=>{draft=new Set();draw()};
 ok.onclick=()=>{const vals=groupValues(c,gs.value,c.rows.map(r=>r.id)).map(v=>v.value),d=[...(draft||[])].filter(v=>vals.includes(v));c.s[key]={group:gs.value,sel:d.length===vals.length?null:d};c.s.demoPage=0;closePop();onApply()};cancel.onclick=closePop;
 pop.append(el('strong',{},'Structure variants'),el('div',{className:'row'},'Group by ',gs),list,el('div',{className:'row'},all,none,ok,cancel));document.body.append(pop);const r=btn.getBoundingClientRect();pop.style.left=Math.max(8,Math.min(r.left,innerWidth-380))+'px';pop.style.top=(r.bottom+4)+'px';
 const away=e=>{if(pop&&!pop.contains(e.target)&&e.target!==btn){closePop();document.removeEventListener('pointerdown',away,true)}};setTimeout(()=>document.addEventListener('pointerdown',away,true),0);pop.addEventListener('keydown',e=>{if(e.key==='Escape'){closePop();btn.focus()}});gs.focus()}
function bar(c){const w=el('div',{id:'demoSrcBar',className:'demo-r6-bar'});const sel=el('select',{id:'demoSrc',title:'Which structures Compare / Overlay draw'});sel.append(new Option('Picked models','picked'),new Option('Associated structures','assoc'));sel.value=c.s.demoSrc||'picked';sel.onchange=()=>{c.s.demoSrc=sel.value;c.s.demoPage=0;redraw(c)};
 const vb=el('button',{type:'button',id:'demoVarBtn',title:'Choose which structure variants of the same sequence are drawn (does not change the picked models)'},'Structure variants');vb.onclick=()=>openPop(c,vb,'demoVar',()=>redraw(c));
 const pg=el('span',{id:'demoPager',hidden:true}),pv=el('button',{type:'button'},'Previous'),nx=el('button',{type:'button'},'Next');pv.onclick=()=>{c.s.demoPage=Math.max(0,(c.s.demoPage|0)-1);redraw(c)};nx.onclick=()=>{c.s.demoPage=(c.s.demoPage|0)+1;redraw(c)};pg.append(pv,el('output',{},''),nx);
 w.append(el('strong',{},'Structures'),sel,vb,pg,el('span',{id:'demoSrcNote',className:'note'}));return w}
/* ---------- Analysis dock (position lives in the Analysis window header) ---------- */
const dockPos=c=>c.s.demoDock==='right'?'right':'bottom';
function applyDock(c){const ce=c.root.querySelector('.center'),dk=ce?.querySelector('.analysis-dock121');if(!ce||!dk)return;let w=ce.querySelector(':scope>.demo-main');const right=dockPos(c)==='right';
 if(right&&!w){w=el('div',{className:'demo-main'});for(const k of [...ce.children])if(k!==dk)w.append(k);ce.prepend(w);ce.classList.add('demo-dock-right');ensureSplit(c,ce,dk)}
 else if(!right&&w){for(const k of [...w.children])ce.insertBefore(k,dk);w.remove();ce.classList.remove('demo-dock-right');ensureSplit(c,ce,dk)}
 dk.style.flexBasis='';dk.style.height='';dk.style.width='';if(right)dk.style.flex='0 0 '+(c.s.demoRightW?c.s.demoRightW+'px':'40%');
 const b=document.getElementById('demoDock');if(b){b.dataset.pos=dockPos(c);b.title='Analysis dock: '+dockPos(c)+' — click to move to '+(right?'bottom':'right');b.setAttribute('aria-label',b.title)}
 queueResize()}
let rq=0;function queueResize(){cancelAnimationFrame(rq);rq=requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')))}
function ensureSplit(c,ce,dk){/* the vertical splitter only exists in right mode */let sp=ce.querySelector(':scope>#demoVSplit');if(dockPos(c)!=='right'){sp?.remove();return}
 if(sp)return;sp=el('div',{id:'demoVSplit',className:'demo-vsplit',role:'separator',tabIndex:0});sp.setAttribute('aria-orientation','vertical');sp.setAttribute('aria-label','Resize analysis window');dk.before(sp);
 const set=w=>{const max=Math.max(280,ce.clientWidth-360);w=Math.max(280,Math.min(max,w));c.s.demoRightW=w;dk.style.flex='0 0 '+w+'px';queueResize()};
 sp.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();sp.setPointerCapture(e.pointerId);sp.classList.add('dragging');const x0=e.clientX,w0=dk.getBoundingClientRect().width,id=e.pointerId;const end=()=>{sp.onpointermove=sp.onpointerup=sp.onpointercancel=sp.onlostpointercapture=null;window.removeEventListener('blur',end);sp.classList.remove('dragging');try{sp.releasePointerCapture(id)}catch(x){}c.changed?.()};sp.onpointermove=m=>{if(m.buttons===0){end();return}set(w0-(m.clientX-x0))};sp.onpointerup=sp.onpointercancel=sp.onlostpointercapture=end;window.addEventListener('blur',end)};
 sp.onkeydown=e=>{const w=dk.getBoundingClientRect().width;if(e.key==='ArrowLeft'){set(w+30);e.preventDefault()}if(e.key==='ArrowRight'){set(w-30);e.preventDefault()}}}
function dockButton(c){const about=document.getElementById('adkAboutBtn');if(!about)return;const dup=document.querySelectorAll('#demoDock');if(dup.length>1)[...dup].slice(1).forEach(x=>x.remove());let b=document.getElementById('demoDock');
 if(!b){b=el('button',{type:'button',id:'demoDock'},'Analysis dock');b.onclick=()=>{c.s.demoDock=dockPos(c)==='right'?'bottom':'right';applyDock(c);c.changed?.()}}
 if(b.nextSibling!==about||b.parentElement!==about.parentElement){about.before(b);b.dataset.pos=dockPos(c);b.title='Analysis dock: '+dockPos(c)+' — click to move to '+(dockPos(c)==='right'?'bottom':'right')}}
/* ---------- list: view mode, structure metadata filter, counts ---------- */
function counts(c){const n=document.getElementById('demoCounts');if(!n)return;const ix=index(c),ids=[...c.selected],sq=new Set(ids.map(id=>R5().groupKey(c,id))),fa=c.demoFilteredAll||c.filtered,fs=new Set(fa.map(x=>R5().groupKey(c,x.id)));
 const k7=window.DEMO_R7?.counts(),eS=k7?k7.enabledSeqs:ix.bySeq.size,eM=k7?k7.enabledModels:c.rows.length;
 n.textContent=eS.toLocaleString()+' unique sequences · '+eM.toLocaleString()+' structure models'+(k7&&(eS<k7.loadedSeqs||eM<k7.loadedModels)?' (enabled of '+k7.loadedSeqs.toLocaleString()+' / '+k7.loadedModels.toLocaleString()+' loaded)':'')+' | shown: '+fs.size.toLocaleString()+' sequences / '+fa.length.toLocaleString()+' models | picked: '+sq.size+' sequences / '+ids.length+' models'}
function decorate(c){counts(c);if(c.s.demoView!=='unique')return;const fs=c.__r6fseq;
 c.root.querySelectorAll('#modelRows .model-row').forEach(row=>{const id=row.dataset.id,ids=(fs?.get(R5().groupKey(c,id))||[id]);const meta=row.querySelector('.model-meta');if(!meta||row.querySelector('.demo-chips'))return;
  const w=el('div',{className:'demo-chips'});w.append(el('span',{className:'note'},ids.length+' associated structure'+(ids.length===1?'':'s')+' '));
  for(const mid of ids){const a=adapt(c,mid),lab=a.variantId||a.method||'model',b=el('button',{type:'button',className:'demo-chip'+(c.selected.has(mid)?' on':'')},lab+(a.plddt!=null?' '+a.plddt.toFixed(1):''));
   b.title=[a.variantLabel||a.method||mid,a.plddt!=null?'mean pLDDT '+a.plddt.toFixed(2):'no pLDDT in the data',a.metadata.structuralState?'structural state: '+a.metadata.structuralState:null,'click to pick/unpick this structure'].filter(Boolean).join(' · ');
   b.onclick=e=>{e.stopPropagation();c.selected.has(mid)?c.selected.delete(mid):c.selected.add(mid);c.s.focus=mid;c.refreshSelection?.();c.renderList()};w.append(b)}
  meta.replaceChildren(w)})}
function fillGroups(c){const s=document.getElementById('demoGroupSel');if(!s||!c.rows?.length)return;const gs=[...new Set(c.rows.map(r=>r.population).filter(Boolean))].sort((a,b)=>a==='WT'?-1:b==='WT'?1:a.localeCompare(b)),key=gs.join('|');if(s.dataset.k===key)return;s.dataset.k=key;s.replaceChildren(new Option('All groups',''),...gs.map(g=>new Option(g,g)));s.value=c.s.demoGroup||''}
function filterUI(c){const pf=c.root.querySelector('#pickFiltered');if(!pf||document.getElementById('demoViewMode'))return;
 const vm=el('div',{id:'demoViewMode',className:'demo-r6-bar'}),vs=el('select',{title:'Unique sequences: one row per sequence with its associated structures. Individual models: one row per structure model.'});vs.append(new Option('Unique sequences','unique'),new Option('Individual models','models'));vs.value=c.s.demoView??='unique';vs.onchange=()=>{c.s.demoView=vs.value;c.applyFilters()};
 const mb=el('button',{type:'button',id:'demoListVarBtn'},'Select variants…');mb.onclick=()=>openPop(c,mb,'demoListVar',()=>c.applyFilters());
 const gsel=el('select',{id:'demoGroupSel',title:'Design group: filter the list (and the counts) by the design group of each sequence. Options come from the loaded data.'});gsel.onchange=()=>{c.s.demoGroup=gsel.value;c.applyFilters()};vm.append(el('strong',{},'View mode'),vs,el('strong',{},'Design group'),gsel,el('strong',{},'Structure metadata'),mb,el('div',{id:'demoCounts',className:'note'}));
 (pf.closest('.section,section,div')||pf.parentElement).insertAdjacentElement('afterend',vm);
 const old=c.applyFilters.bind(c);c.applyFilters=async(...a)=>{const r=await old(...a);const st=c.s.demoListVar;let f=c.filtered;if(window.DEMO_R7?.on())f=f.filter(x=>DEMO_R7.listOn(x.id));if(st&&st.sel!=null)f=f.filter(x=>passes(c,x.id,st));if(c.s.demoGroup)f=f.filter(x=>(c.byId.get(x.id)?.population??'')===c.s.demoGroup);c.demoFilteredAll=f;
  const fs=new Map();for(const x of f){const k=R5().groupKey(c,x.id);if(!fs.has(k))fs.set(k,[]);fs.get(k).push(x.id)}for(const v of fs.values())v.sort((p,q)=>adapt(c,p).order-adapt(c,q).order);c.__r6fseq=fs;
  if(c.s.demoView==='unique'){const keep=new Set([...fs.values()].map(v=>v[0]));f=f.filter(x=>keep.has(x.id))}
  c.filtered=f;c.renderList?.();counts(c);const b=document.getElementById('demoListVarBtn');if(b)b.textContent=st&&st.sel!=null?'Variants: '+st.sel.length+' selected…':'Select variants…';return r};
 const oldR=c.renderList.bind(c);c.renderList=(...a)=>{const r=oldR(...a);decorate(c);return r};c.applyFilters();}
/* ---------- Export FASTA / CSV ---------- */
const safeName=v=>String(v??'').replace(/[\x00-\x1f\x7f\\/:*?"<>|]+/g,'_').replace(/\.(fasta|fa|csv|zip)$/i,'').replace(/^[.\s]+|[.\s]+$/g,'').slice(0,120);
const csvCell=v=>{if(v==null||v==='')return '';if(typeof v==='number')return Number.isFinite(v)?String(v):'';let s=String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const csvText=(head,rows)=>head.map(csvCell).join(',')+'\r\n'+rows.map(r=>head.map(h=>csvCell(r[h])).join(',')).join('\r\n')+'\r\n';
const crcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=~0;for(let i=0;i<b.length;i++)c=crcT[(c^b[i])&255]^(c>>>8);return ~c>>>0};
function zip(files){const enc=new TextEncoder(),parts=[],cd=[];let off=0;const u16=v=>[v&255,v>>8&255],u32=v=>[v&255,v>>8&255,v>>16&255,v>>>24&255];
 for(const [name,text] of files){const nb=enc.encode(name),db=enc.encode(text),crc=crc32(db),h=new Uint8Array([0x50,0x4b,3,4,...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(db.length),...u32(db.length),...u16(nb.length),...u16(0)]);parts.push(h,nb,db);
  cd.push(new Uint8Array([0x50,0x4b,1,2,...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(db.length),...u32(db.length),...u16(nb.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nb);off+=h.length+nb.length+db.length}
 const cds=cd.reduce((n,x)=>n+x.length,0);return new Blob([...parts,...cd,new Uint8Array([0x50,0x4b,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(cds),...u32(off),0,0])],{type:'application/zip'})}
function save(blob,name){const a=el('a',{href:URL.createObjectURL(blob),download:name});document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
function scopeIds(c,scope){const uniq=a=>[...new Set(a)];const en=window.DEMO_R7?.on()?(a=>a.filter(id=>DEMO_R7.listOn(id))):(a=>a);if(scope==='picked')return en(uniq([...c.selected]));if(scope==='visible')return en(uniq(c.renderStats114?.visibleIds||[]));if(scope==='filtered')return en(uniq((c.demoFilteredAll||c.filtered).map(r=>r.id)));return en(c.rows.map(r=>r.id))}
function seqOf(c,id,aligned){const r=c.sequenceRowMap113?.get(id)||c.sequenceResult?.rows?.find(x=>x.id===id);if(!r)return null;const raw=r.full_sequence||r.sequence||'';return aligned?(r.sequence||raw):raw.replace(/[-.\s]/g,'')}
const FIELDS=[['seqid','Sequence ID'],['modelid','Model ID'],['group','Design group'],['seq','Amino-acid sequence'],['len','Sequence length'],['source','Source'],['method','Method / Tool'],['variant','Structure variant'],['state','Structural state'],['conf','Confidence metrics'],['other','Other available metrics']];
const CONF=['mean_plddt','ptm','ranking_score','pae_interface'];
function build(c,o){const off7=window.DEMO_R7?.off()||new Set(),CONFx=CONF.filter(k=>!off7.has(k)),ids=scopeIds(c,o.scope),aligned=o.seqmode==='aligned',bySeq=new Map();for(const id of ids){const a=adapt(c,id),k=R5().groupKey(c,id);if(!bySeq.has(k))bySeq.set(k,{sid:a.sequenceId,ids:[]});bySeq.get(k).ids.push(id)}
 const seqs=[...bySeq.values()],fast=[],srows=[],mrows=[],miss=[];const grp=id=>c.byId.get(id)?.population??'';
 const metrics=new Set(),known=new Set(['atoms','residues','source_kind','import_tool','population','name','id',...CONF]);
 if(o.fields.other)for(const id of ids.slice(0,50)){const r=c.byId.get(id)||{};for(const [k,v] of Object.entries(r))if(Number.isFinite(v)&&!known.has(k)&&!off7.has(k)&&!/^(\$\.|x\.)/.test(k)&&!/_code$/.test(k)||k==='predicted_state_code')metrics.add(k)}
 for(const s of seqs){const first=s.ids[0],sq=seqOf(c,first,aligned);if(sq==null){miss.push(s.sid);continue}
  if(o.unit==='unique')fast.push('>'+s.sid+' n_models='+s.ids.length+(grp(first)?' group='+grp(first):'')+'\n'+sq);
  else for(const id of s.ids){const a=adapt(c,id);fast.push('>'+s.sid+'|'+id+'|'+(a.variantLabel||a.method||'model')+'\n'+(seqOf(c,id,aligned)??sq))}
  srows.push({seqid:s.sid,group:grp(first),seq:seqOf(c,first,false),len:seqOf(c,first,false).length,n_models:s.ids.length});
  for(const id of s.ids){const a=adapt(c,id),r=c.byId.get(id)||{},row={seqid:s.sid,modelid:id,group:grp(id),source:a.sourceType,method:a.method,variant:a.variantLabel,state:a.metadata.structuralState};for(const k of CONFx){const v=a.metadata.confidenceMetrics?.[k];row[k]=Number.isFinite(v)?v:null}for(const k of metrics)row[k]=Number.isFinite(r[k])?r[k]:null;mrows.push(row)}}
 const sh=[],mh=[],pick=(arr,k,lab)=>{if(o.fields[k])arr.push(lab)};
 if(o.fields.seqid)sh.push('sequence_id');if(o.fields.group)sh.push('design_group');if(o.fields.seq)sh.push('sequence');if(o.fields.len)sh.push('sequence_length');sh.push('n_models');
 mh.push('sequence_id');if(o.fields.modelid)mh.push('model_id');if(o.fields.group)mh.push('design_group');if(o.fields.source)mh.push('source');if(o.fields.method)mh.push('method_tool');if(o.fields.variant)mh.push('structure_variant');if(o.fields.state)mh.push('structural_state');if(o.fields.conf)mh.push(...CONFx);if(o.fields.other)mh.push(...metrics);
 const ex7=window.DEMO_R7?.extraCols?.();if(ex7){mh.push(...ex7.heads);for(const r of mrows)r.__x=ex7.row(r.modelid)}
 const smap=r=>({sequence_id:r.seqid,design_group:r.group,sequence:r.seq,sequence_length:r.len,n_models:r.n_models}),mmap=r=>({sequence_id:r.seqid,model_id:r.modelid,design_group:r.group,source:r.source,method_tool:r.method,structure_variant:r.variant,structural_state:r.state,...Object.fromEntries([...CONF,...metrics].map(k=>[k,r[k]])),...(r.__x||{})});
 return {fasta:fast.join('\n')+'\n',nFasta:fast.length,seqCsv:csvText(sh,srows.map(smap)),modCsv:csvText(mh,mrows.map(mmap)),nSeq:srows.length,nModels:mrows.length,miss,nIds:ids.length}}
function openExport(){const c=C();if(!c)return;document.getElementById('demoExportDlg')?.remove();const d=el('dialog',{id:'demoExportDlg',className:'demo-r5-dialog demo-export'});
 const opt={scope:'picked',unit:'unique',seqmode:'original'},fields=Object.fromEntries(FIELDS.map(f=>[f[0],true]));
 const radio=(name,vals)=>vals.map(([v,l],i)=>{const lab=el('label',{className:'inline'}),r=el('input',{type:'radio',name:'dx_'+name,value:v});r.checked=opt[name]===v;r.onchange=()=>{opt[name]=v;upd()};lab.append(r,' '+l);return lab});
 const nameIn=el('input',{type:'text',id:'dxName',maxLength:120,placeholder:'ShowGN_export',autocomplete:'off'}),summ=el('div',{id:'dxSummary',className:'note'}),outs={fasta:true,seq:true,mod:true,zip:false},ob=[['fasta','FASTA'],['seq','Sequence metadata CSV'],['mod','Structure metadata CSV'],['zip','ZIP archive']].map(([k,l])=>{const lab=el('label',{className:'inline'}),i=el('input',{type:'checkbox',id:'dxOut_'+k});i.checked=outs[k];i.onchange=()=>{outs[k]=i.checked;upd()};lab.append(i,' '+l);return lab}),
  fb=FIELDS.map(([k,l])=>{const lab=el('label',{className:'inline'}),i=el('input',{type:'checkbox',id:'dxF_'+k});i.checked=true;i.onchange=()=>{fields[k]=i.checked};lab.append(i,' '+l);return lab});
 const ex=el('button',{type:'button',className:'primary',id:'dxExport'},'Export'),cancel=el('button',{type:'button',id:'dxCancel'},'Cancel');
 const upd=()=>{const ids=scopeIds(c,opt.scope),seqs=new Set(ids.map(i=>R5().groupKey(c,i)));summ.textContent=seqs.size.toLocaleString()+' unique sequences · '+ids.length.toLocaleString()+' structure models'+(opt.unit==='unique'?' (FASTA: '+seqs.size.toLocaleString()+' records)':' (FASTA: '+ids.length.toLocaleString()+' records)');ex.disabled=!ids.length||!(outs.fasta||outs.seq||outs.mod)};
 ex.onclick=()=>{const o={...opt,fields:{...fields}},b=build(c,o),base=safeName(nameIn.value)||'ShowGN_export',files=[];if(outs.fasta)files.push([base+'.fasta',b.fasta]);if(outs.seq)files.push([base+'_sequences.csv',b.seqCsv]);if(outs.mod)files.push([base+'_models.csv',b.modCsv]);
  window.DEMO_EXPORT_LAST={files:files.map(f=>f[0]),nFasta:b.nFasta,nSeq:b.nSeq,nModels:b.nModels,missing:b.miss.length};
  if(outs.zip)save(zip(files),base+'.zip');else for(const [n,t] of files)save(new Blob([t],{type:n.endsWith('.csv')?'text/csv':'text/plain'}),n);d.close()};cancel.onclick=()=>d.close();d.addEventListener('close',()=>d.remove());
 d.append(el('h3',{},'Export sequences and metadata'),el('label',{},'File name '),nameIn,el('div',{className:'dx-grp'},el('strong',{},'Scope'),...radio('scope',[['picked','Picked models'],['visible','Visible structures'],['filtered','Filtered data'],['all','All loaded data']])),
  el('div',{className:'dx-grp'},el('strong',{},'Export unit'),...radio('unit',[['unique','Unique sequences'],['models','Individual structure models']])),el('div',{className:'dx-grp'},el('strong',{},'Sequence'),...radio('seqmode',[['original','Original sequence'],['aligned','Aligned sequence']])),
  el('div',{className:'dx-grp'},el('strong',{},'Chain '),(()=>{const s=el('select',{id:'dxChain'});s.append(new Option('Designed / Auto','auto'));return s})()),el('div',{className:'dx-grp'},el('strong',{},'Output'),...ob),el('div',{className:'dx-grp'},el('strong',{},'CSV fields'),...fb),summ,el('div',{className:'row demo-r5-actions'},cancel,ex));
 document.body.append(d);d.showModal();upd();nameIn.focus()}
window.DEMO_EXPORT={open:openExport,build:(o)=>build(C(),o),scopeIds:s=>scopeIds(C(),s),zip,adapt:id=>adapt(C(),id)};
/* ---------- misc: dock host, main analysis view ---------- */
window.DEMO_R6={snapName:(d='ShowGN_snapshot.png')=>d};
function install(c){if(c.__demoR6||!c.renderList||!R5()||!c.root.querySelector('.viewport'))return;c.__demoR6=true;c.demoVisible=ids=>visible(c,ids);
 const vp=c.root.querySelector('.viewport');vp.parentElement.insertBefore(bar(c),vp);filterUI(c);note(c);applyDock(c);
 setInterval(()=>{fillGroups(c);note(c);dockButton(c);const z=c.sequenceRowMap113?.size||0;if(z!==c.__r6sz){c.__r6sz=z;c.applyFilters()}},700)}
setInterval(()=>{const c=C();if(window.IKKI?.module==='showgun'&&c&&!c.closed)install(c)},700);
})();