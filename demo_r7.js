/* r7: Data Source Editor (node graph), Data Format registry and data-source filter.
   Works on top of the IkkiTosen v2.0.2 controller (window.IKKI.controller) and demo_r5/demo_r6.
   Sources never delete data: OFF only removes records from display / analysis scope. */
(()=>{'use strict';
const C=()=>window.IKKI?.controller,R5=()=>window.DEMO_R5,AN=()=>window.ADK_ANALYSIS;
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const [a,v] of Object.entries(p)){if(a==='dataset')Object.assign(e.dataset,v);else if(a==='style')e.style.cssText=v;else if(a in e&&a!=='list')e[a]=v;else e.setAttribute(a,v)}for(const x of k)if(x!=null)e.append(x);return e};
const KEY='ikki.r8.state',REC='ikki.r8.rec.',NW=300,TYPES={seq:'Sequences',str:'Structures',ext:'Extra data'};
const AA=/^[A-Z]+$/,PARSE_OK=new Set(['fasta','mpnn_fasta','delimited','json_records']);
/* ---------------- format registry ---------------- */
const BUILTIN_FORMATS=[
 {id:'fasta',name:'FASTA / Multi-FASTA',tool:'Generic',type:'seq',exts:['.fa','.fasta','.faa','.txt'],parser:'fasta',idRule:'header',chain:'slash',desc:'One record per ">" header; the first header token is the design ID.'},
 {id:'proteinmpnn',name:'ProteinMPNN FASTA',tool:'ProteinMPNN',type:'seq',exts:['.fa','.fasta'],parser:'mpnn_fasta',idRule:'header',chain:'slash',desc:'ProteinMPNN output; header fields (score, T, seed, ...) become generation parameters.'},
 {id:'ligandmpnn',name:'LigandMPNN FASTA',tool:'LigandMPNN',type:'seq',exts:['.fa','.fasta'],parser:'mpnn_fasta',idRule:'header',chain:'slash',desc:'LigandMPNN output (same header layout as ProteinMPNN).'},
 {id:'seq-csv',name:'CSV (sequence table)',tool:'Generic',type:'seq',exts:['.csv'],parser:'delimited',idRule:'column:id',chain:'slash',desc:'Columns: an ID column and a "sequence" column.'},
 {id:'seq-tsv',name:'TSV (sequence table)',tool:'Generic',type:'seq',exts:['.tsv','.tab'],parser:'delimited',idRule:'column:id',chain:'slash',desc:'Tab-separated; ID and "sequence" columns.'},
 {id:'published-seq',name:'Published design set (bundle)',tool:'ProteinMPNN',type:'seq',exts:[],parser:'bundle',idRule:'sequence_id',chain:'single',builtin:true,readonly:true,desc:'Sequences of the published data set.'},
 {id:'pdb',name:'PDB',tool:'Generic',type:'str',exts:['.pdb','.ent'],parser:'structure-file',idRule:'filename',chain:'auto',desc:'Requires the full IkkiTosen structure importer.'},
 {id:'mmcif',name:'mmCIF',tool:'Generic',type:'str',exts:['.cif','.mmcif'],parser:'structure-file',idRule:'filename',chain:'auto',desc:'Requires the full IkkiTosen structure importer.'},
 {id:'af2',name:'AlphaFold 2',tool:'AlphaFold 2',type:'str',exts:['.pdb','.cif'],parser:'structure-file',idRule:'filename',chain:'auto',desc:'Requires the full IkkiTosen structure importer.'},
 {id:'af3',name:'AlphaFold 3',tool:'AlphaFold 3',type:'str',exts:['.cif'],parser:'structure-file',idRule:'filename',chain:'auto',desc:'Requires the full IkkiTosen structure importer.'},
 {id:'colabfold',name:'ColabFold',tool:'ColabFold',type:'str',exts:['.pdb'],parser:'structure-file',idRule:'filename',chain:'auto',desc:'Requires the full IkkiTosen structure importer.'},
 {id:'esmfold',name:'ESMFold',tool:'ESMFold',type:'str',exts:['.pdb'],parser:'structure-file',idRule:'filename',chain:'auto',desc:'Requires the full IkkiTosen structure importer.'},
 {id:'published-str',name:'Published AF3 predictions (bundle)',tool:'AlphaFold 3',type:'str',exts:[],parser:'bundle',idRule:'structure_id',chain:'auto',builtin:true,readonly:true,desc:'Structures of the published data set.'},
 {id:'ext-csv',name:'CSV (extra data)',tool:'Generic',type:'ext',exts:['.csv'],parser:'delimited',idRule:'column:id',chain:'auto',desc:'An ID column plus numeric/text property columns.'},
 {id:'ext-tsv',name:'TSV (extra data)',tool:'Generic',type:'ext',exts:['.tsv','.tab'],parser:'delimited',idRule:'column:id',chain:'auto',desc:'An ID column plus numeric/text property columns.'},
 {id:'ext-json',name:'JSON records (extra data)',tool:'Generic',type:'ext',exts:['.json'],parser:'json_records',idRule:'column:id',chain:'auto',desc:'A JSON array of objects (or {"records":[...]}) with an id field.'},
 {id:'ext-mpnn',name:'ProteinMPNN scores',tool:'ProteinMPNN',type:'ext',exts:['.csv','.tsv'],parser:'delimited',idRule:'column:sequence_id',chain:'auto',target:'sequence',desc:'Per-sequence scores; the ID column must be a sequence ID.'},
 {id:'ext-plddt',name:'pLDDT',tool:'AlphaFold',type:'ext',exts:['.csv','.tsv','.json'],parser:'delimited',idRule:'column:model_id',chain:'auto',target:'model',desc:'Per-model pLDDT table.'},
 {id:'ext-pae',name:'PAE',tool:'AlphaFold',type:'ext',exts:['.csv','.tsv','.json'],parser:'delimited',idRule:'column:model_id',chain:'auto',target:'model',desc:'Per-model PAE summary table.'},
 {id:'ext-rmsd',name:'RMSD',tool:'Generic',type:'ext',exts:['.csv','.tsv'],parser:'delimited',idRule:'column:model_id',chain:'auto',target:'model',desc:'Per-model RMSD table.'},
 {id:'ext-md',name:'MD-derived properties',tool:'MD',type:'ext',exts:['.csv','.tsv'],parser:'delimited',idRule:'column:id',chain:'auto',desc:'Per-structure/sequence properties derived from MD.'},
 {id:'ext-exp',name:'Experimental measurements',tool:'Experiment',type:'ext',exts:['.csv','.tsv'],parser:'delimited',idRule:'column:sequence_id',chain:'auto',target:'sequence',desc:'Measurements per sequence.'},
 {id:'published-ext',name:'Published table (bundle)',tool:'ProteinMPNN / AlphaFold 3',type:'ext',exts:[],parser:'bundle',idRule:'id',chain:'auto',builtin:true,readonly:true,desc:'Columns of the published data set.'}];
const PARSER_LABEL={fasta:'FASTA reader',mpnn_fasta:'ProteinMPNN FASTA reader',delimited:'CSV/TSV table reader',json_records:'JSON records reader','structure-file':'Structure file importer (full application only)','custom-python':'Custom Python adapter (full application only)'};
/* ---------------- state ---------------- */
let S=null,rev=0,IDX=null,ENB=null,seqMap=null,ready=false;
const load=()=>{try{return JSON.parse(sessionStorage.getItem(KEY))}catch(e){return null}};
const save=()=>{try{sessionStorage.setItem(KEY,JSON.stringify({v:1,nodes:S.nodes.map(n=>({...n,rec:undefined})),conns:S.conns,formats:S.formats,view:S.view,seq:S.seq,deleted:S.deleted}))}catch(e){}};
const saveRec=n=>{try{if(n.rec)sessionStorage.setItem(REC+n.id,JSON.stringify(n.rec));else sessionStorage.removeItem(REC+n.id)}catch(e){n.statusNote='records too large to persist; reload the file after a page reload'}};
const formats=()=>[...BUILTIN_FORMATS,...(S?.formats||[])];
const fmt=id=>formats().find(f=>f.id===id);
const node=id=>S.nodes.find(n=>n.id===id);
const base=n=>n.ref?node(n.ref)||n:n;
function idx(c){if(IDX&&IDX.n===c.rows.length)return IDX;const sidOf=new Map(),cond=new Map(),seqGroup=new Map(),seqModels=new Map(),groups=new Map(),modelsOfCond=new Map();
 for(const r of c.rows){const sid=AN().sidOfName(r.name)||('m:'+r.id);sidOf.set(r.id,sid);let k=r.condition_code;k=(k===0||k===1||k===2)?'OCU'[k]:((/_([OCU])$/.exec(r.name||'')||[])[1]||'U');cond.set(r.id,k);
  if(!modelsOfCond.has(k))modelsOfCond.set(k,new Set());modelsOfCond.get(k).add(r.id);if(!seqModels.has(sid))seqModels.set(sid,[]);seqModels.get(sid).push(r.id);const g=r.population||'Unspecified';seqGroup.set(sid,g);if(!groups.has(g))groups.set(g,new Set());groups.get(g).add(sid)}
 return IDX={n:c.rows.length,sidOf,cond,seqGroup,seqModels,groups,modelsOfCond}}
const EXT_DEF=[
 {key:'conf',title:'Confidence scores',fmt:'published-ext',target:'model',keys:['mean_plddt','plddt','plddt_res','ptm','iptm','ranking_score','pae_interface','fraction_disordered','has_clash'],tool:'AlphaFold 3'},
 {key:'mpnn',title:'ProteinMPNN scores',fmt:'published-ext',target:'sequence',keys:['mean_nll','nll_O','nll_C','delta_nll_O','delta_nll_C','worst_nll','nll_range','wt_identity','mutation_count','pareto_front'],tool:'ProteinMPNN'},
 {key:'design',title:'Design metadata',fmt:'published-ext',target:'sequence',keys:['sampling_temp','wt_bias','mut_bin_code'],tool:'ProteinMPNN'},
 {key:'metrics',title:'Structure metrics',fmt:'published-ext',target:'model',keys:['rmsd_CORE_O','rmsd_CORE_C','rmsd_LIDNMP_O','rmsd_LIDNMP_C','native_contacts_O','native_contacts_C','dist_LID_CORE','dist_NMP_CORE','rotation_deg','predicted_state_code','condition_code'],tool:'AlphaFold 3 + analysis'}];
const COND_TITLE={O:'Open template (O)',C:'Closed template (C)',U:'No template (U)'};
function defaults(c){const I=idx(c),nodes=[],conns=[];const gs=[...I.groups.keys()].sort((a,b)=>a==='WT'?-1:b==='WT'?1:a.localeCompare(b));
  nodes.push({id:'seq-adk',type:'seq',format:'published-seq',title:'AdK designs',autoTitle:'AdK designs',titleManual:false,path:'data/bundle/sequences.tsv.gz + designs.tsv.gz  (attachments: scores.tsv.gz, provenance.json)',enabled:true,builtin:true,key:'ALL',groups:gs,groupsOff:[],x:30,y:150});
  ['O','C','U'].forEach((k,i)=>nodes.push({id:'str-'+k,type:'str',format:'published-str',title:COND_TITLE[k],autoTitle:COND_TITLE[k],titleManual:false,path:'data/bundle/structures.tsv.gz  (subset: condition '+k+')',enabled:true,builtin:true,key:k,x:470,y:20+i*295}));
  for(const t of nodes.filter(n=>n.type==='str'))conns.push({id:'c-seq-adk-'+t.id,from:'seq-adk',to:t.id,rule:'sequence_id (normalized amino-acid sequence)'});
 return {v:1,nodes,conns,formats:[],view:{x:20,y:20,k:1},seq:1,deleted:[]}}
function ensureState(c){if(S&&ready)return;if(!c.rows?.length)return;const saved=load(),def=defaults(c);
 if(saved&&saved.nodes){S={...def,...saved};for(const n of S.nodes)if(!n.builtin){try{n.rec=JSON.parse(sessionStorage.getItem(REC+n.id)||'null')||undefined}catch(e){}if(n.rec)n.sids=new Set(n.rec.map(r=>r.key).filter(Boolean));}}
 else S=def;
 ready=true;bump(c,true)}
/* ---------------- membership / enabled sets ---------------- */
function members(n,I){n=base(n);if(n.type==='seq'){if(n.builtin){const r=new Set();for(const g of n.groups||[])if(!(n.groupsOff||[]).includes(g))for(const x of I.groups.get(g)||[])r.add(x);return r}return n.sids||new Set()}if(n.type==='str'){if(n.builtin)return I.modelsOfCond.get(n.key)||new Set();return new Set()}return new Set()}
function enabled(c){if(ENB&&ENB.rev===rev&&ENB.n===c.rows.length)return ENB;const I=idx(c),seq=new Set(),str=new Set(),all=new Set(),off=new Set();
 for(const n of S.nodes){const m=members(n,I);if(n.type==='seq'){const bn=base(n);if(bn.builtin)for(const g of bn.groups||[])for(const x of I.groups.get(g)||[])all.add(x);for(const x of m){all.add(x);if(n.enabled)seq.add(x)}}if(n.type==='str'&&n.enabled)for(const x of m)str.add(x)}
 for(const n of S.nodes)if(n.type==='ext'&&!n.enabled)for(const k of base(n).keys||[])off.add(k);for(const n of S.nodes)if(n.type==='ext'&&n.enabled)for(const k of base(n).keys||[])off.delete(k);
 return ENB={rev,n:c.rows.length,seq,str,all,off}}
const on=()=>{const c=C();return !!(c&&ready&&c.rows?.length)};
const modelOn=id=>{const c=C();if(!on())return true;return enabled(c).str.has(id)};
const seqOn=sid=>{const c=C();if(!on())return true;return enabled(c).seq.has(sid)};
const listOn=id=>{const c=C();if(!on())return true;const e=enabled(c);return e.str.has(id)&&(S.scope==='all'||e.seq.has(idx(c).sidOf.get(id)))};
/* ---------------- titles ---------------- */
function autoTitle(n,info){const used=new Set(S.nodes.filter(x=>x!==n).map(x=>x.title));let t=info?.dataset||(info?.file?info.file.replace(/\.[^.]+$/,''):'')||info?.dir||'';if(!t){const f=fmt(n.format);t=((f?.tool&&f.tool!=='Generic'?f.tool:TYPES[n.type])+' '+(S.seq));}
 let u=t,i=2;while(used.has(u))u=t+' ('+i++ +')';return u}
function uniqueTitle(n,t){const used=new Set(S.nodes.filter(x=>x!==n).map(x=>x.title));let u=t,i=2;while(used.has(u))u=t.replace(/ \(\d+\)$/,'')+' ('+i++ +')';return u}
function refreshTitle(n,info){if(n.titleManual)return;n.autoTitle=autoTitle(n,info);n.title=n.autoTitle}
/* ---------------- parsers (browser side) ---------------- */
const normSeq=s=>String(s||'').toUpperCase().replace(/[\s*.\-]/g,'');
const chainKey=(s,rule)=>{const ch=String(s||'').split(rule==='colon'?':':'/').map(normSeq).filter(Boolean);return ch.join('/')};
function parseFasta(text,f){const recs=[],errs=[];let h=null,buf=[];const push=()=>{if(h==null)return;const hdr=h.trim(),id=(hdr.split(/[\s,|]+/)[0]||'').trim(),seq=buf.join(''),key=chainKey(seq,f.chain);
  const par={};if(f.parser==='mpnn_fasta')for(const m of hdr.matchAll(/([A-Za-z_]+)=([^,\s]+)/g))par[m[1]]=m[2];
  if(!id||!key||!/^[A-Z/]+$/.test(key))errs.push(id||('record '+(recs.length+errs.length+1)));else recs.push({id,hdr,seq:key,par})};
 for(const line of text.split(/\r?\n/)){if(line.startsWith('>')){push();h=line.slice(1);buf=[]}else if(h!=null)buf.push(line.trim())}push();
 const dataset=(/^#\s*dataset[:=]\s*(.+)$/im.exec(text)||[])[1];return {recs,errs,dataset}}
function splitDelim(text,d){const rows=[];let cur=[],cell='',q=false;for(let i=0;i<text.length;i++){const ch=text[i];if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=ch}else if(ch==='"')q=true;else if(ch===d){cur.push(cell);cell=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;cur.push(cell);cell='';if(cur.some(x=>x!==''))rows.push(cur);cur=[]}else cell+=ch}cur.push(cell);if(cur.some(x=>x!==''))rows.push(cur);return rows}
function parseTable(text,f,file){const d=/\.tsv$|\.tab$/i.test(file||'')||f.id.endsWith('tsv')?'\t':(text.split('\n',1)[0].includes('\t')&&!text.split('\n',1)[0].includes(',')?'\t':',');const rows=splitDelim(text,d);if(!rows.length)return {head:[],rows:[]};const head=rows[0].map(s=>s.trim());return {head,rows:rows.slice(1).map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]??''])))}}
function idColumn(head,rule){const m=/^column:(.+)$/.exec(rule||'');if(m&&head.includes(m[1]))return m[1];return head.find(h=>/^(sequence_id|model_id|structure_id|design_id|id|name)$/i.test(h))||head[0]}
function parseJson(text){const j=JSON.parse(text),a=Array.isArray(j)?j:(j.records||j.data||[]);if(!Array.isArray(a))throw new Error('JSON must be an array of objects or {"records":[...]}');const head=[...new Set(a.flatMap(o=>Object.keys(o||{})))];return {head,rows:a.map(o=>Object.fromEntries(head.map(k=>[k,o?.[k]??'']))),dataset:Array.isArray(j)?undefined:(j.dataset_name||j.dataset)}}
const sha=async t=>{try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){let h=0;for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return 'h'+h}};
async function seqToSid(){await AN().ready();if(seqMap)return seqMap;seqMap=new Map();for(const [sid,s] of AN().data().seq)seqMap.set(normSeq(s),sid);return seqMap}
const STATUS={none:'No data',loaded:'Loaded',error:'Error',unsupported:'Unsupported',loading:'Loading'};
async function loadFile(n,file){const c=C(),f=fmt(n.format);n.status='loading';n.error='';n.errorCount=0;n.rec=undefined;n.sids=undefined;n.match=undefined;n.dupFile=false;n.statusNote='';saveRec(n);commit(c,{soft:true});
 try{
  if(!f||!PARSE_OK.has(f.parser)){n.status='unsupported';n.error='Format "'+(f?.name||n.format)+'" needs the '+(PARSER_LABEL[f?.parser]||'full application')+'; the web demo cannot read this file type.';R5().unavailable('Loading '+(f?.name||'this format'),'This format needs a parser that is not implemented in the web demo.');return}
  if(!file.size){n.status='error';n.error='Empty file (0 bytes)';n.errorCount=1;n.count=0;return}
  const text=await file.text(),hash=await sha(text),other=S.nodes.find(x=>x!==n&&x.hash===hash);n.hash=hash;n.fileName=file.name;n.path=file.name+'  (local file, read in this browser)';
  if(f.type==='seq'){let P;if(f.parser==='fasta'||f.parser==='mpnn_fasta')P=parseFasta(text,f);else{const T=f.parser==='json_records'?parseJson(text):parseTable(text,f,file.name),ic=idColumn(T.head,f.idRule),sc=T.head.find(h=>/^(sequence|seq|aa_sequence)$/i.test(h));if(!sc)throw new Error('No "sequence" column (columns: '+T.head.join(', ')+')');P={recs:[],errs:[]};for(const r of T.rows){const id=String(r[ic]||'').trim(),key=chainKey(r[sc],f.chain);if(!id||!key||!/^[A-Z/]+$/.test(key))P.errs.push(id||'row');else P.recs.push({id,hdr:id,seq:key,par:{}})}P.dataset=T.rows[0]?.dataset||T.rows[0]?.dataset_name}
   const sm=await seqToSid(),seen=new Map();let dup=0;for(const r of P.recs){r.key=sm.get(r.seq)||'u:'+r.seq;r.matched=sm.has(r.seq);if(seen.has(r.id))dup++;seen.set(r.id,1)}
   n.rec=P.recs;n.sids=new Set(P.recs.map(r=>r.key));n.count=P.recs.length;n.uniqueCount=n.sids.size;n.errorCount=P.errs.length;n.errorIds=P.errs.slice(0,20);
   n.match={matched:P.recs.filter(r=>r.matched).length,unmatched:P.recs.filter(r=>!r.matched).length,ambiguous:0,duplicated:dup+(P.recs.length-n.sids.size),invalid:P.errs.length};
   refreshTitle(n,{dataset:P.dataset,file:file.name});n.status=P.recs.length?'loaded':'error';if(!P.recs.length){n.error='No valid sequence records';}
  }else if(f.type==='ext'){const T=f.parser==='json_records'?parseJson(text):parseTable(text,f,file.name);if(!T.rows.length)throw new Error('No data rows');const ic=idColumn(T.head,f.idRule),props=T.head.filter(h=>h!==ic&&!/^(dataset|dataset_name)$/i.test(h));
   const I=idx(c),sm=await seqToSid(),byName=new Map(c.rows.map(r=>[r.name,r.id])),sidSet=new Set(I.seqModels.keys()),tgt=f.target||'auto',seen=new Set();const m={matched:0,unmatched:0,ambiguous:0,duplicated:0,invalid:0},rec=[];
   for(const r of T.rows){const v=String(r[ic]??'').trim();if(!v){m.invalid++;continue}if(seen.has(v))m.duplicated++;seen.add(v);let t=null;
    const asModel=c.byId.has(v)?v:byName.get(v),asSid=sidSet.has(v)?v:sm.get(normSeq(v));
    if(tgt==='model'){if(asModel)t={type:'model',id:asModel};else if(asSid){m.ambiguous++;rec.push({ambiguous:true,v});continue}}
    else if(tgt==='sequence'){const sid=asSid||(asModel&&I.sidOf.get(asModel));if(sid)t={type:'sequence',id:sid}}
    else{if(asModel)t={type:'model',id:asModel};else if(asSid)t={type:'sequence',id:asSid}}
    if(!t){m.unmatched++;continue}m.matched++;const p={};for(const k of props){const x=r[k];p[k]=(x!==''&&Number.isFinite(+x))?+x:x}rec.push({id:v,t,p})}
   n.rec=rec;n.keys=props;n.count=rec.filter(r=>!r.ambiguous).length;n.errorCount=m.invalid;n.match=m;n.target=tgt;refreshTitle(n,{dataset:T.dataset||T.rows[0]?.dataset||T.rows[0]?.dataset_name,file:file.name});n.status=n.count?'loaded':'error';if(!n.count)n.error='No record could be matched to a loaded sequence or model'+(m.ambiguous?' ('+m.ambiguous+' ambiguous)':'');
  }
  if(other){n.dupFile=true;n.statusNote='Same content as "'+other.title+'" — treated as duplicated; unique counts are not doubled.'}
  saveRec(n);
 }catch(e){n.status='error';n.error=String(e.message||e).slice(0,200);n.errorCount=Math.max(1,n.errorCount|0)}
 finally{commit(c)}}
/* ---------------- mapping stats ---------------- */
function connStats(cn){const c=C(),a=node(cn.from),b=node(cn.to);if(!a||!b||!ready)return null;const I=idx(c),res={matched:0,unmatched:0,ambiguous:0,duplicated:0,invalid:0,targets:0};
 if(a.type==='seq'&&b.type==='str'){const sids=members(a,I),models=members(b,I);for(const sid of sids){const ms=(I.seqModels.get(sid)||[]).filter(id=>models.has(id));if(ms.length)res.matched++;else res.unmatched++;res.targets+=ms.length}res.invalid=(a.match?.invalid|0);res.duplicated=(a.match?.duplicated|0);res.unit='sequences'}
 else if(b.type==='ext'){const m=base(b);if(m.builtin){const src=members(a,I);let n=0;if(a.type==='seq'){const tgtModel=m.target==='model';for(const sid of src){n++;res.targets+=tgtModel?(I.seqModels.get(sid)||[]).length:1}res.matched=n}else{for(const id of src){n++}res.matched=n;res.targets=n}res.unit=a.type==='seq'?'sequences':'models'}
  else{const mm=b.match||{};Object.assign(res,{matched:mm.matched|0,unmatched:mm.unmatched|0,ambiguous:mm.ambiguous|0,duplicated:mm.duplicated|0,invalid:mm.invalid|0,targets:b.count|0});res.unit='records'}}
 else res.invalid=1;return res}
const validPair=(a,b)=>(a.type==='seq'&&(b.type==='str'||b.type==='ext'))||(a.type==='str'&&b.type==='ext');
/* ---------------- commit / filters ---------------- */
let pend=0;
function bump(c,first){rev++;ENB=null;if(!first)save();renderPanel(c);renderEditor();updateCounts(c)}
function commit(c,o={}){if(!c||c.closed){return}bump(c);if(o.soft)return;cancelAnimationFrame(pend);pend=requestAnimationFrame(async()=>{try{await c.applyFilters?.();c.rebuild?c.rebuild():c.changed?.();c.refreshSelection?.();c.renderList?.();updateCounts(c);syncSelects()}catch(e){console.warn('r7 commit',e)}})}
function syncSelects(){const c=C();if(!on())return;const off=enabled(c).off;if(!off.size&&!document.querySelector('option[data-r7off]'))return;for(const o of document.querySelectorAll('.sidebar select option,#analysisDock121 select option,.analysis-dock121 select option,.center select option')){const hide=off.has(o.value);if(hide&&!o.dataset.r7off){o.dataset.r7off='1';o.hidden=true;o.disabled=true}else if(!hide&&o.dataset.r7off){delete o.dataset.r7off;o.hidden=false;o.disabled=false}}}
function counts(c){if(!on())return null;const I=idx(c),e=enabled(c),sel=[...c.selected],vis=sel.filter(id=>e.str.has(id)),fa=c.demoFilteredAll||c.filtered||[];
 return {loadedModels:c.rows.length,loadedSeqs:e.all.size||I.seqModels.size,enabledModels:e.str.size,enabledSeqs:e.seq.size,matchingModels:fa.length,matchingSeqs:new Set(fa.map(x=>I.sidOf.get(x.id))).size,picked:sel.length,pickedSeqs:new Set(sel.map(id=>I.sidOf.get(id))).size,visiblePicked:vis.length,hiddenPicked:sel.length-vis.length,linkedModels:[...e.str].filter(id=>e.seq.has(I.sidOf.get(id))).length,scope:S.scope||'linked'}}
function updateCounts(c){const p=document.getElementById('r7Counts');const k=counts(c);if(!p||!k)return;const row=(id,l,v,t)=>'<div data-r7="'+id+'" title="'+t+'"><span>'+l+'</span><b>'+v+'</b></div>',f=x=>x.toLocaleString();
 p.innerHTML=row('loaded','Loaded records',f(k.loadedSeqs)+' seq / '+f(k.loadedModels)+' models','All records loaded from all sources')+row('enabled','Enabled records',f(k.enabledSeqs)+' seq / '+f(k.enabledModels)+' models','Records whose Source is ON')+row('matching','Matching records',f(k.matchingSeqs)+' seq / '+f(k.matchingModels)+' models','Enabled records that also pass search/filters')+row('picked','Picked records',f(k.pickedSeqs)+' seq / '+f(k.picked)+' models','All picked models (also hidden ones)')+row('visiblepicked','Visible picked',f(k.visiblePicked)+' / '+f(k.picked)+' models'+(k.hiddenPicked?' ('+f(k.hiddenPicked)+' hidden by Source OFF)':''),'Picked models of enabled Structure sources')+row('linked','Linked models',f(k.linkedModels),'Enabled models whose sequence is also enabled')+row('unique','Unique sequences',f(k.enabledSeqs)+' of '+f(k.loadedSeqs),'Enabled / loaded; a sequence from several sources is counted once')+row('models','Structure models',f(k.enabledModels)+' of '+f(k.loadedModels),'Enabled / loaded structure models')}
/* ---------------- left panel ---------------- */
const nodeCount=(n,c)=>{const I=idx(c);if(n.type==='ext')return base(n).builtin?(n.target==='model'?c.rows.length:I.seqModels.size):(n.count|0);if(n.builtin||n.ref)return members(n,I).size;return n.uniqueCount??n.count??0};
const statusOf=n=>n.builtin||n.ref?'loaded':(n.status||'none');
function renderPanel(c){if(!c||!ready)return;const host=c.root.querySelector('.data-pane121')||c.root.querySelector('.sidebar-tools114');if(!host)return;let p=document.getElementById('r7Panel');
 if(!p){p=el('div',{id:'r7Panel',className:'section r7-panel'});host.prepend(p)}
 const open=el('button',{type:'button',id:'r7Open',title:'Open the Data Source Editor (node graph)'},'Data sources…');open.onclick=()=>openEditor();
 const head=el('div',{className:'r7-ph'},el('strong',{},'Data sources'),el('span',{className:'grow'}),open);const kids=[head];
 for(const t of ['seq','str','ext']){const list=S.nodes.filter(n=>n.type===t);const g=el('div',{className:'r7-pg','data-type':t}),gh=el('div',{className:'r7-pgh'},el('span',{className:'r7-dot t-'+t}),el('b',{},TYPES[t]),el('span',{className:'grow'}));
  const all=el('button',{type:'button','data-r7all':t},'All'),none=el('button',{type:'button','data-r7none':t},'None');all.onclick=()=>{for(const n of list)n.enabled=true;commit(c)};none.onclick=()=>{for(const n of list)n.enabled=false;commit(c)};gh.append(all,none);g.append(gh);
  if(!list.length)g.append(el('div',{className:'note'},'No node'));
  for(const n of list){const cb=el('input',{type:'checkbox',checked:!!n.enabled});cb.dataset.nodeId=n.id;cb.setAttribute('aria-label','Enable '+n.title);cb.onchange=()=>{n.enabled=cb.checked;commit(c)};const st=statusOf(n);
   g.append(el('label',{className:'r7-pr'+(n.enabled?'':' off'),title:n.title+' · '+STATUS[st]+(n.error?' · '+n.error:'')},cb,el('span',{className:'t'},n.title),el('span',{className:'c'},nodeCount(n,c).toLocaleString()),el('span',{className:'s st-'+st,title:STATUS[st]},'●')));
    if(n.builtin&&n.groups){const I=idx(c);for(const gr of n.groups){const gc=el('input',{type:'checkbox',checked:!(n.groupsOff||[]).includes(gr)});gc.dataset.group=gr;gc.dataset.nodeId=n.id;gc.setAttribute('aria-label','Enable group '+gr);gc.onchange=()=>{n.groupsOff=(n.groupsOff||[]).filter(x=>x!==gr);if(!gc.checked)n.groupsOff.push(gr);commit(c)};g.append(el('label',{className:'r7-pr r7-grp'+(gc.checked&&n.enabled?'':' off'),title:'Group '+gr+' of '+n.title},gc,el('span',{className:'t'},gr),el('span',{className:'c'},((I.groups.get(gr)||new Set()).size).toLocaleString())))}}}
  kids.push(g)}
 const sc=el('select',{id:'r7Scope',title:'Which structure models are shown'});sc.append(new Option('Structures: all enabled','all'),new Option('Structures: linked to enabled sequences','linked'));sc.value=S.scope||'linked';sc.onchange=()=>{S.scope=sc.value;commit(c)};kids.push(el('label',{className:'r7-scope'},el('span',{},'Structure scope'),sc));
  kids.push(el('div',{id:'r7Counts',className:'r7-counts'}));p.replaceChildren(...kids);updateCounts(c)}
/* ---------------- Node editor ---------------- */
let ED=null,ctrlAbort=null;
function nodePos(n){return n}
function openEditor(){const c=C();if(!c||!ready)return;if(ED){ED.root.hidden=false;renderEditor();return}
 const root=el('div',{id:'r7Editor',className:'r7-ed',role:'dialog','aria-modal':'true','aria-label':'Data Source Editor'});
 const add=(t)=>{const b=el('button',{type:'button',id:'r7Add_'+t,className:'r7-add t-'+t},'Add '+TYPES[t]);b.onclick=()=>addNode(t);return b};
 const bar=el('div',{className:'r7-bar'},el('strong',{},'Data Source Editor'),el('span',{className:'grow'}),add('ext'),add('seq'),add('str'),el('span',{className:'r7-sep'}),
  (()=>{const b=el('button',{type:'button',id:'r7Fit'},'Fit all nodes');b.onclick=fit;return b})(),(()=>{const b=el('button',{type:'button',id:'r7Reset'},'Reset layout');b.onclick=resetLayout;return b})(),(()=>{const b=el('button',{type:'button',id:'r7Restore',title:'Re-add deleted published Source nodes and connections'},'Restore published sources');b.onclick=restoreDefaults;return b})(),
  (()=>{const b=el('button',{type:'button',id:'r7Close',className:'primary'},'Close');b.onclick=closeEditor;return b})());
 const canvas=el('div',{className:'r7-canvas',tabIndex:0}),world=el('div',{className:'r7-world'}),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','r7-links');svg.setAttribute('width','4000');svg.setAttribute('height','3000');world.append(svg);canvas.append(world);
 const foot=el('div',{className:'r7-foot'},el('div',{id:'r7Msg',className:'note'},'Drag a node header to move, drag an output port (right) onto an input port (left) to connect, wheel to zoom, drag the background / middle button / Space+drag to pan. Edits stay in this browser session only.'),el('div',{id:'r7Report',className:'r7-report'}));
 const tg=el('button',{type:'button',id:'r7RepToggle'},'Connection details');tg.onclick=()=>foot.classList.toggle('r7-fcol');foot.prepend(tg);foot.classList.add('r7-fcol');
  root.append(bar,canvas,foot);document.body.append(root);
 ED={root,canvas,world,svg,foot,sel:null,selLink:null,nodes:new Map(),ab:new AbortController()};
 const sg={signal:ED.ab.signal};
 root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&!e.target.closest('dialog')){closeEditor();return}if((e.key==='Delete'||e.key==='Backspace')&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)){if(ED.selLink)disconnect(ED.selLink);else if(ED.sel)removeNode(ED.sel)}},sg);
 root.addEventListener('wheel',e=>{if(!e.target.closest('.r7-canvas'))return;e.preventDefault();const r=canvas.getBoundingClientRect(),v=S.view,k=Math.max(.25,Math.min(2.5,v.k*(e.deltaY<0?1.1:1/1.1))),mx=e.clientX-r.left,my=e.clientY-r.top;v.x=mx-(mx-v.x)*(k/v.k);v.y=my-(my-v.y)*(k/v.k);v.k=k;applyView();save()},{passive:false,signal:ED.ab.signal});
 canvas.addEventListener('pointerdown',e=>{const alt=e.button===1||(ED.space&&e.button===0);if(!alt&&(e.button!==0||e.target.closest('.r7-node,.r7-link,.r7-hit')))return;if(alt)e.stopPropagation();e.preventDefault();canvas.focus();selectNode(null);selectLink(null);const id=e.pointerId,x0=e.clientX,y0=e.clientY,v0={...S.view};canvas.setPointerCapture(id);canvas.classList.add('panning');
  const mv=m=>{if(m.pointerId!==id)return;if(m.buttons===0){end();return}S.view.x=v0.x+m.clientX-x0;S.view.y=v0.y+m.clientY-y0;applyView()},end=()=>{canvas.removeEventListener('pointermove',mv);for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.removeEventListener(t,end);window.removeEventListener('blur',end);canvas.classList.remove('panning');try{canvas.releasePointerCapture(id)}catch(x){}save()};
  canvas.addEventListener('pointermove',mv);for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,end);window.addEventListener('blur',end)},{signal:sg.signal,capture:true});
  root.addEventListener('keydown',e=>{if(e.code==='Space'&&!/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)){ED.space=true;e.preventDefault()}},sg);root.addEventListener('keyup',e=>{if(e.code==='Space')ED.space=false},sg);window.addEventListener('blur',()=>{ED.space=false},sg);
 canvas.addEventListener('scroll',()=>{canvas.scrollTop=0;canvas.scrollLeft=0},sg);applyView();renderEditor();const msg=document.getElementById('r7Msg');if(msg)msg.textContent=msg.textContent;requestAnimationFrame(()=>{if(!S.fitted&&S.nodes.length)fit()})}
function closeEditor(){if(!ED)return;ED.root.hidden=true;save()}
function applyView(){if(!ED)return;const v=S.view;ED.world.style.transform='translate('+v.x+'px,'+v.y+'px) scale('+v.k+')'}
function fit(){if(!ED||!S.nodes.length)return;const r=ED.canvas.getBoundingClientRect();let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const n of S.nodes){const h=ED.nodes.get(n.id)?.el.offsetHeight||230;x0=Math.min(x0,n.x);y0=Math.min(y0,n.y);x1=Math.max(x1,n.x+NW);y1=Math.max(y1,n.y+h)}
 const k=Math.max(.5,Math.min(1.2,Math.min((r.width-40)/(x1-x0),(r.height-40)/(y1-y0))));S.view={k,x:(r.width-(x1-x0)*k)/2-x0*k,y:(r.height-(y1-y0)*k)/2-y0*k};S.fitted=true;applyView();save()}
function resetLayout(){const c=C(),d=defaults(c);for(const n of S.nodes){const o=d.nodes.find(x=>x.id===n.id);if(o){n.x=o.x;n.y=o.y}}
 const free=S.nodes.filter(n=>!d.nodes.some(x=>x.id===n.id));free.forEach((n,i)=>{n.x=1350;n.y=30+i*290});S.view={x:20,y:20,k:1};applyView();renderEditor();save();setTimeout(fit,0)}
function restoreDefaults(){const c=C(),d=defaults(c);let added=0;for(const n of d.nodes)if(!node(n.id)){S.nodes.push(n);added++}for(const cn of d.conns)if(!S.conns.some(x=>x.id===cn.id)&&node(cn.from)&&node(cn.to))S.conns.push(cn);commit(c);msg(added?added+' published source node(s) restored.':'All published sources are present.')}
function msg(t){const m=document.getElementById('r7Msg');if(m)m.textContent=t}
function addNode(t,over={}){const c=C(),f=formats().find(x=>x.type===t&&!x.builtin)||formats().find(x=>x.type===t);S.seq=(S.seq|0)+1;const col=S.nodes.filter(n=>n.type===t).length;const n={id:'u-'+t+'-'+Date.now().toString(36)+S.seq,type:t,format:f.id,title:'',autoTitle:'',titleManual:false,path:'',enabled:true,builtin:false,status:'none',count:0,errorCount:0,x:t==='seq'?30:t==='str'?470:910,y:30+col*290,...over};
 const reserved=new Set(S.nodes.map(x=>Math.round(x.x)+':'+Math.round(x.y)));while(reserved.has(Math.round(n.x)+':'+Math.round(n.y)))n.y+=290;refreshTitle(n,{});S.nodes.push(n);commit(c);selectNode(n.id);return n}
function removeNode(id){const c=C(),n=node(id);if(!n)return;S.nodes=S.nodes.filter(x=>x.id!==id);S.conns=S.conns.filter(x=>x.from!==id&&x.to!==id);if(n.builtin)(S.deleted??=[]).push(id);for(const x of S.nodes)if(x.ref===id)x.ref=null;try{sessionStorage.removeItem(REC+id)}catch(e){}if(ED?.sel===id)ED.sel=null;commit(c);msg('Node "'+n.title+'" removed. Loaded data are unchanged; "Restore published sources" brings published nodes back.')}
function duplicate(id){const c=C(),n=node(id);if(!n)return;const copy={...n,rec:n.rec,id:'u-'+n.type+'-'+Date.now().toString(36)+(S.seq=(S.seq|0)+1),x:n.x+36,y:n.y+36,builtin:false,ref:n.builtin?n.id:(n.ref||null),titleManual:false};
 if(n.builtin){copy.sids=undefined;copy.keys=n.keys;copy.target=n.target}copy.titleManual=false;copy.title=n.title;copy.autoTitle=n.autoTitle;const used=new Set(S.nodes.map(x=>x.title));let t=n.title,i=2;while(used.has(t))t=n.title.replace(/ \(\d+\)$/,'')+' ('+i++ +')';copy.title=t;copy.titleManual=true;
 S.nodes.push(copy);for(const cn of S.conns.filter(x=>x.from===id||x.to===id).slice())S.conns.push({...cn,id:'c-'+Math.random().toString(36).slice(2,9),from:cn.from===id?copy.id:cn.from,to:cn.to===id?copy.id:cn.to});if(copy.rec)saveRec(copy);commit(c);selectNode(copy.id)}
function connect(from,to){const c=C(),a=node(from),b=node(to);if(!a||!b||a===b)return msg('Invalid connection');if(!validPair(a,b))return msg('Invalid connection: '+TYPES[a.type]+' → '+TYPES[b.type]+' is not allowed (Sequences → Structures / Extra data, Structures → Extra data).');
 if(S.conns.some(x=>x.from===from&&x.to===to))return msg('These nodes are already connected.');const cn={id:'c-'+Math.random().toString(36).slice(2,9),from,to,rule:a.type==='seq'&&b.type==='str'?'sequence_id (normalized amino-acid sequence)':(b.target==='model'?'model_id':b.target==='sequence'?'sequence_id':'auto: model_id, then sequence_id')};S.conns.push(cn);commit(c);selectLink(cn.id);const s=connStats(cn);msg('Connected "'+a.title+'" → "'+b.title+'": '+(s?'Matched '+s.matched+' · Unmatched '+s.unmatched+' · Ambiguous '+s.ambiguous+' · Duplicated '+s.duplicated+' · Invalid '+s.invalid:'no mapping'))}
function disconnect(id){const c=C();S.conns=S.conns.filter(x=>x.id!==id);if(ED)ED.selLink=null;commit(c);msg('Connection removed (data and the other connections are unchanged).')}
function selectNode(id){if(!ED)return;ED.sel=id;for(const [k,v] of ED.nodes)v.el.classList.toggle('sel',k===id)}
function selectLink(id){if(!ED)return;ED.selLink=id;if(id)ED.foot.classList.remove('r7-fcol');drawLinks();renderReport()}
/* node DOM */
function mkNode(n){const c=C();const root=el('div',{className:'r7-node t-'+n.type,dataset:{id:n.id}});root.style.width=NW+'px';
 const sw=el('input',{type:'checkbox',className:'r7-sw',title:'Enabled / Disabled'});sw.dataset.r7sw=n.id;sw.onchange=()=>{n.enabled=sw.checked;commit(C())};
 const col=el('button',{type:'button',className:'r7-ic',title:'Collapse / expand'},'▾');col.dataset.r7col=n.id;col.onclick=()=>{n.collapsed=!n.collapsed;renderEditor();drawLinks();save()};const dup=el('button',{type:'button',className:'r7-ic',title:'Duplicate node'},'⧉'),del=el('button',{type:'button',className:'r7-ic',title:'Delete node'},'✕');dup.dataset.r7dup=n.id;del.dataset.r7del=n.id;dup.onclick=()=>duplicate(n.id);del.onclick=()=>removeNode(n.id);
 const hd=el('div',{className:'r7-nh'},el('span',{className:'r7-ty'},TYPES[n.type]),el('b',{className:'r7-ht'},''),el('span',{className:'grow'}),sw,col,dup,del);
 const sel=el('select',{className:'r7-fmt'});sel.dataset.r7fmt=n.id;const plus=el('button',{type:'button',className:'r7-plus',title:'Add Format'},'＋');plus.dataset.r7plus=n.id;plus.onclick=()=>formatDialog(n.id);
 sel.onchange=()=>{n.format=sel.value;n.status='none';n.rec=undefined;n.sids=undefined;n.match=undefined;n.count=0;n.error='';n.errorCount=0;n.statusNote='';saveRec(n);refreshTitle(n,{});commit(C())};
 const path=el('input',{type:'text',className:'r7-path',placeholder:'File name or path',spellcheck:false});path.dataset.r7path=n.id;
 const fin=el('input',{type:'file',hidden:true,className:'r7-file'});fin.dataset.r7file=n.id;fin.onchange=()=>{const f=fin.files[0];fin.value='';if(!f)return;if(n.type==='str'){n.status='unsupported';n.error='Structure files cannot be imported in the web demo.';n.path=f.name;commit(C());R5().unavailable('Importing structure files','Importing PDB / mmCIF / prediction folders needs the full IkkiTosen application. The web demo can show the published structures.');return}loadFile(n,f)};
 const file=el('button',{type:'button',className:'r7-choose'},'File…'),dir=el('button',{type:'button',className:'r7-choose'},'Folder…');file.dataset.r7filebtn=n.id;dir.dataset.r7dirbtn=n.id;file.onclick=()=>fin.click();dir.onclick=()=>R5().unavailable('Loading a folder or server directory','Reading arbitrary server or local directories needs the full IkkiTosen application.');
 path.onchange=()=>{if(n.builtin||n.ref)return;const v=path.value.trim();if(!v)return;n.path=v;n.status='error';n.error='Invalid path: the web demo cannot read paths. Use File… to pick a local file.';n.errorCount=1;commit(C());R5().unavailable('Reading a path from the server','The web demo cannot read files by path. Use "File…" for a local FASTA/CSV/TSV/JSON file.')};
 const title=el('input',{type:'text',className:'r7-title',placeholder:'Title (auto)',maxLength:80});title.dataset.r7title=n.id;title.onchange=()=>{const v=title.value.trim();if(!v){n.titleManual=false;refreshTitle(n,{file:n.fileName});}else{n.titleManual=true;n.title=uniqueTitle(n,v)}commit(C())};
 const stat=el('div',{className:'r7-stat'}),warn=el('div',{className:'r7-warn'});
 const row=(l,...k)=>el('label',{className:'r7-row'},el('span',{},l),...k);root.append(hd,el('div',{className:'r7-nb'},row('Tool / Format',el('span',{className:'r7-fr'},sel,plus)),row('Path',el('span',{className:'r7-fr'},path,file,dir,fin)),row('Title',title),stat,warn));
 const pin=el('span',{className:'r7-port in',title:'Input connector'}),pout=el('span',{className:'r7-port out',title:'Output connector (drag to an input port)'});pin.dataset.node=pout.dataset.node=n.id;pin.dataset.r7port='in:'+n.id;pout.dataset.r7port='out:'+n.id;root.append(pin,pout);
 hd.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button,input,select'))return;e.preventDefault();e.stopPropagation();selectNode(n.id);selectLink(null);const id=e.pointerId,x0=e.clientX,y0=e.clientY,nx=n.x,ny=n.y;hd.setPointerCapture(id);root.classList.add('drag');
  const mv=m=>{if(m.pointerId!==id)return;if(m.buttons===0){end();return}n.x=nx+(m.clientX-x0)/S.view.k;n.y=ny+(m.clientY-y0)/S.view.k;root.style.left=n.x+'px';root.style.top=n.y+'px';drawLinks()},end=()=>{hd.removeEventListener('pointermove',mv);for(const t of ['pointerup','pointercancel','lostpointercapture'])hd.removeEventListener(t,end);window.removeEventListener('blur',end);root.classList.remove('drag');try{hd.releasePointerCapture(id)}catch(x){}save()};
  hd.addEventListener('pointermove',mv);for(const t of ['pointerup','pointercancel','lostpointercapture'])hd.addEventListener(t,end);window.addEventListener('blur',end)});
 root.addEventListener('pointerdown',e=>{if(e.button===0&&!e.target.closest('.r7-port'))selectNode(n.id)});
 pout.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();const id=e.pointerId,cv=ED.canvas;pout.setPointerCapture(id);const tmp=document.createElementNS('http://www.w3.org/2000/svg','path');tmp.setAttribute('class','r7-link tmp');ED.svg.append(tmp);const a=portXY(n.id,'out');
  const world=p=>{const r=ED.canvas.getBoundingClientRect();return {x:(p.clientX-r.left-S.view.x)/S.view.k,y:(p.clientY-r.top-S.view.y)/S.view.k}};
  const mv=m=>{if(m.pointerId!==id)return;if(m.buttons===0){cancel();return}const q=world(m);tmp.setAttribute('d',curve(a,q));const t=document.elementFromPoint(m.clientX,m.clientY)?.closest?.('.r7-port.in');for(const p of ED.root.querySelectorAll('.r7-port.in.hot'))p.classList.remove('hot');if(t)t.classList.add('hot')};
  const fin2=(m,ok)=>{pout.removeEventListener('pointermove',mv);for(const t of ['pointerup','pointercancel','lostpointercapture'])pout.removeEventListener(t,up);window.removeEventListener('blur',cancel);tmp.remove();for(const p of ED.root.querySelectorAll('.r7-port.in.hot'))p.classList.remove('hot');try{pout.releasePointerCapture(id)}catch(x){}if(ok&&m){const t=document.elementFromPoint(m.clientX,m.clientY)?.closest?.('.r7-port.in');if(t&&t.dataset.node)connect(n.id,t.dataset.node)}};
  const up=m=>{if(m.type==='pointerup')fin2(m,true);else fin2(null,false)},cancel=()=>fin2(null,false);pout.addEventListener('pointermove',mv);for(const t of ['pointerup','pointercancel','lostpointercapture'])pout.addEventListener(t,up);window.addEventListener('blur',cancel)});
 return {el:root,sw,sel,path,title,stat,warn,fin}}
const curve=(a,b)=>{const dx=Math.max(60,Math.abs(b.x-a.x)/2);return 'M'+a.x+' '+a.y+' C'+(a.x+dx)+' '+a.y+' '+(b.x-dx)+' '+b.y+' '+b.x+' '+b.y};
function portXY(id,side){const n=node(id);return {x:n.x+(side==='out'?NW:0),y:n.y+17}}
function drawLinks(){if(!ED)return;for(const p of [...ED.svg.querySelectorAll('.r7-link:not(.tmp),.r7-hit')])p.remove();
 for(const cn of S.conns){const a=node(cn.from),b=node(cn.to);if(!a||!b)continue;const d=curve(portXY(cn.from,'out'),portXY(cn.to,'in')),on=a.enabled&&b.enabled;
  const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);p.setAttribute('class','r7-link f-'+a.type+(on?'':' off')+(ED.selLink===cn.id?' sel':''));p.dataset.cid=cn.id;
  const hit=document.createElementNS('http://www.w3.org/2000/svg','path');hit.setAttribute('d',d);hit.setAttribute('class','r7-hit');hit.dataset.cid=cn.id;const t=document.createElementNS('http://www.w3.org/2000/svg','title');const s=connStats(cn);t.textContent=a.title+' → '+b.title+(s?'  |  Matched '+s.matched+' · Unmatched '+s.unmatched+' · Ambiguous '+s.ambiguous+' · Duplicated '+s.duplicated+' · Invalid '+s.invalid:'');hit.append(t);
  hit.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();ED.canvas.focus();selectNode(null);selectLink(cn.id)});ED.svg.append(p,hit)}}
function renderReport(){if(!ED)return;const r=ED.foot.querySelector('#r7Report');const rows=S.conns.map(cn=>({cn,a:node(cn.from),b:node(cn.to),s:connStats(cn)})).filter(x=>x.a&&x.b&&x.s);
 const sel=ED.selLink?rows.filter(x=>x.cn.id===ED.selLink):rows;const f=x=>x.toLocaleString();
 r.innerHTML='<table><thead><tr><th>Connection</th><th>Rule</th><th>Matched</th><th>Unmatched</th><th>Ambiguous</th><th>Duplicated</th><th>Invalid</th><th></th></tr></thead><tbody>'+sel.map(x=>'<tr data-cid="'+x.cn.id+'"'+(ED.selLink===x.cn.id?' class="sel"':'')+'><td>'+esc(x.a.title)+' → '+esc(x.b.title)+'</td><td>'+esc(x.cn.rule)+'</td><td>'+f(x.s.matched)+'</td><td>'+f(x.s.unmatched)+'</td><td>'+f(x.s.ambiguous)+'</td><td>'+f(x.s.duplicated)+'</td><td>'+f(x.s.invalid)+'</td><td>'+(ED.selLink===x.cn.id?'<button type="button" data-r7disc="'+x.cn.id+'">Disconnect</button>':'')+'</td></tr>').join('')+'</tbody></table>'+(ED.selLink?'<button type="button" id="r7ShowAll">Show all connections</button>':'<div class="note">'+rows.length+' connection(s). Click a connection line to select it.</div>');
 const d=r.querySelector('[data-r7disc]');if(d)d.onclick=()=>disconnect(d.dataset.r7disc);const sa=r.querySelector('#r7ShowAll');if(sa)sa.onclick=()=>selectLink(null);for(const tr of r.querySelectorAll('tbody tr'))tr.onclick=e=>{if(e.target.closest('button'))return;selectLink(tr.dataset.cid)}}
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function renderEditor(){if(!ED||!S)return;const c=C();const live=new Set(S.nodes.map(n=>n.id));for(const [id,v] of ED.nodes)if(!live.has(id)){v.el.remove();ED.nodes.delete(id)}
 for(const n of S.nodes){let v=ED.nodes.get(n.id);if(!v){v=mkNode(n);ED.nodes.set(n.id,v);ED.world.append(v.el)}
  v.el.style.left=n.x+'px';v.el.style.top=n.y+'px';v.el.classList.toggle('off',!n.enabled);v.el.classList.toggle('collapsed',!!n.collapsed);v.el.classList.toggle('sel',ED.sel===n.id);v.sw.checked=!!n.enabled;v.el.querySelector('.r7-ht').textContent='· '+(n.title||'');
  const fl=formats().filter(f=>f.type===n.type&&(!f.readonly||f.id===n.format)),keep=v.sel.value;v.sel.replaceChildren(...fl.map(f=>{const o=new Option(f.name+(f.tool&&f.tool!=='Generic'?'  ['+f.tool+']':'')+(PARSE_OK.has(f.parser)||f.parser==='bundle'?'':'  (unsupported)'),f.id);return o}));v.sel.value=n.format;v.sel.disabled=!!(n.builtin||n.ref);
  if(document.activeElement!==v.path)v.path.value=n.path||'';v.path.readOnly=!!(n.builtin||n.ref);if(document.activeElement!==v.title){v.title.value=n.title||'';v.title.placeholder='Title (auto: '+(n.autoTitle||'—')+')'}
  const st=statusOf(n),cnt=nodeCount(n,c),bits=['<span class="st-'+st+'">● '+STATUS[st]+'</span>','Records: <b>'+cnt.toLocaleString()+'</b>','Errors: <b>'+((n.errorCount|0).toLocaleString())+'</b>'];{const bn=base(n);if(bn.builtin&&bn.groups){const I=idx(c);bits.push('Groups: '+bn.groups.map(g=>g+' '+(I.groups.get(g)||new Set()).size+((bn.groupsOff||[]).includes(g)?' (off)':'')).join(' · '))}else if(bn.builtin&&bn.type==='str')bits.push('Subset of structures.tsv.gz · AlphaFold 3 · condition '+bn.key)}if(n.match)bits.push('Matched '+n.match.matched+' / unmatched '+n.match.unmatched+(n.match.ambiguous?' / ambiguous '+n.match.ambiguous:'')+(n.match.duplicated?' / duplicated '+n.match.duplicated:''));
  v.stat.innerHTML=bits.join(' · ');v.warn.textContent=[n.error,n.statusNote,n.ref?'Duplicate of "'+(node(n.ref)?.title||'removed source')+'"':''].filter(Boolean).join(' · ');v.warn.hidden=!v.warn.textContent;
  v.el.querySelector('.r7-port.in').classList.toggle('na',n.type==='seq');}
 drawLinks();renderReport()}
/* ---------------- format dialog ---------------- */
function formatDialog(nodeId){const n=node(nodeId);document.getElementById('r7FormatDlg')?.remove();const d=el('dialog',{id:'r7FormatDlg',className:'demo-r5-dialog r7-fdlg'});const type=n?.type||'seq';
 const f={name:el('input',{type:'text',id:'r7fName',maxLength:60}),tool:el('input',{type:'text',id:'r7fTool',maxLength:60}),type:el('select',{id:'r7fType'}),exts:el('input',{type:'text',id:'r7fExts',placeholder:'.fa, .fasta'}),parser:el('select',{id:'r7fParser'}),idRule:el('select',{id:'r7fIdRule'}),idArg:el('input',{type:'text',id:'r7fIdArg',placeholder:'column name or regex',hidden:true}),chain:el('select',{id:'r7fChain'}),meta:el('textarea',{id:'r7fMeta',rows:2,placeholder:'key=value (one per line)'}),desc:el('textarea',{id:'r7fDesc',rows:2})};
 for(const [k,v] of Object.entries(TYPES))f.type.append(new Option(v,k));f.type.value=type;for(const [k,v] of Object.entries(PARSER_LABEL))f.parser.append(new Option(v,k));
 for(const [k,v] of [['header','First header token'],['header-regex','Header regex (group 1)'],['column','Column name'],['filename','File name (without extension)']])f.idRule.append(new Option(v,k));for(const [k,v] of [['slash','Chains separated by "/"'],['colon','Chains separated by ":"'],['single','Single chain'],['auto','Auto (from structure)']])f.chain.append(new Option(v,k));
 f.idRule.onchange=()=>{f.idArg.hidden=!/regex|column/.test(f.idRule.value)};const err=el('div',{className:'r7-err',role:'alert'});
 const lab=(l,e)=>el('label',{className:'r7-frow'},el('span',{},l),e),save1=el('button',{type:'button',className:'primary',id:'r7fSave'},'Register format'),cancel=el('button',{type:'button',id:'r7fCancel'},'Cancel');
 save1.onclick=()=>{err.textContent='';const name=f.name.value.trim(),exts=f.exts.value.split(/[,\s]+/).filter(Boolean).map(x=>x.startsWith('.')?x.toLowerCase():'.'+x.toLowerCase());
  if(!name)return err.textContent='Format name is required.';if(formats().some(x=>x.name.toLowerCase()===name.toLowerCase()))return err.textContent='A format with this name already exists.';if(f.exts.value.trim()&&!exts.every(x=>/^\.[a-z0-9]{1,10}$/.test(x)))return err.textContent='File extensions must look like ".fa, .csv".';
  if(f.parser.value==='custom-python'){d.close();return R5().unavailable('Custom Python adapters','Running custom adapter code is only possible in the full IkkiTosen application. It is never run in the web demo.')}
  if(f.idRule.value==='header-regex'){try{new RegExp(f.idArg.value)}catch(e){return err.textContent='Invalid regular expression: '+e.message}}
  const meta={};for(const l of f.meta.value.split('\n')){const m=/^\s*([^=\s]+)\s*=\s*(.*)$/.exec(l);if(m)meta[m[1]]=m[2]}
  const id='user-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,30)+'-'+Date.now().toString(36).slice(-4),rule=f.idRule.value==='column'?'column:'+(f.idArg.value.trim()||'id'):f.idRule.value==='header-regex'?'regex:'+f.idArg.value:f.idRule.value;
  const ok=PARSE_OK.has(f.parser.value);S.formats.push({id,name,tool:f.tool.value.trim()||'Generic',type:f.type.value,exts,parser:f.parser.value,idRule:rule,chain:f.chain.value,meta,desc:f.desc.value.trim(),user:true,supported:ok});
  if(n&&n.type===f.type.value){n.format=id;n.status='none';refreshTitle(n,{})}commit(C());d.close();if(!ok)R5().unavailable('Loading "'+name+'" files','The format was registered, but its parser ('+PARSER_LABEL[f.parser.value]+') is not available in the web demo, so files of this format are reported as Unsupported.');else msg('Format "'+name+'" registered.')};
 cancel.onclick=()=>d.close();d.addEventListener('close',()=>d.remove());
 d.append(el('h3',{},'Add Data Format'),el('p',{className:'note'},'Registering a format only describes how to read it. Files are readable only if the chosen parser exists in this build; otherwise they are reported as Unsupported.'),lab('Format name',f.name),lab('Tool name',f.tool),lab('Data type',f.type),lab('File extensions',f.exts),lab('Parser / Adapter',f.parser),lab('ID extraction rule',el('span',{},f.idRule,f.idArg)),lab('Chain mapping',f.chain),lab('Optional metadata',f.meta),lab('Description',f.desc),err,el('div',{className:'row demo-r5-actions'},cancel,save1));
 (ED?.root||document.body).append(d);d.showModal();f.name.focus()}
/* ---------------- extra columns for CSV export ---------------- */
function extraCols(){const c=C();if(!on())return null;const I=idx(c),nodes=S.nodes.filter(n=>n.type==='ext'&&n.enabled&&!n.builtin&&n.rec&&n.status==='loaded');if(!nodes.length)return null;const heads=[],by=new Map();
 for(const n of nodes)for(const k of n.keys||[]){const h='extra:'+n.title+':'+k;heads.push(h)}
 for(const n of nodes)for(const r of n.rec){if(r.ambiguous)continue;const ids=r.t.type==='model'?[r.t.id]:(I.seqModels.get(r.t.id)||[]);for(const id of ids){const o=by.get(id)||{};for(const k of n.keys||[])o['extra:'+n.title+':'+k]=r.p[k];by.set(id,o)}}
 return {heads,row:id=>by.get(id)||{}}}
/* ---------------- install ---------------- */
function install(c){if(c.__r7||!c.rows?.length||!c.root.querySelector('#pickFiltered')||!window.DEMO_R6||!R5()?.unavailable)return;c.__r7=true;ensureState(c);renderPanel(c);commit(c);
 setInterval(()=>{if(c.closed)return;if(!document.getElementById('r7Panel'))renderPanel(c);updateCounts(c);syncSelects()},800)}
setInterval(()=>{const c=C();if(window.IKKI?.module==='showgun'&&c&&!c.closed)install(c)},700);
window.DEMO_R7={on,modelOn,seqOn,listOn,off:()=>on()?enabled(C()).off:new Set(),extraCols,counts:()=>counts(C()),open:openEditor,close:closeEditor,state:()=>S,formats,idx:()=>idx(C()),stats:connStats,get rev(){return rev},addNode,connect,disconnect,removeNode,duplicate,loadFile,enabled:()=>enabled(C())};
})();
