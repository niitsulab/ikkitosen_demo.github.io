/* IkkiTosen 1.40: SomaTO Data, Display and lower detail panels.
 * This runs after enhanceSomaTO142 and keeps the existing upload, frame and
 * alignment engines. UI-only state is saved through the controller's session.
 */
import {uploadFiles,toast} from './common.js';
import {mountDetails} from './somato/details.js';
import {installSomaE2} from './somato/e23.js';
import {residueKey,bindPointerSelect} from './sequence/selection.js';

const get=(root,id)=>root.querySelector('#'+id);
const make=(tag,cls='',label='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=label;return n;};
const safe=fn=>(...args)=>Promise.resolve().then(()=>fn(...args)).catch(e=>{if(e?.name!=='AbortError')toast(e?.message||String(e));});
const dynamic=sys=>sys?.has_trajectory===true||(sys?.has_trajectory==null&&!!sys?.trajectory);

function installData143(ctrl){
 const root=ctrl.root,s=ctrl.s,box=get(root,'somaData138')||root.querySelector('.soma-data138');if(!box)return;   // E3: release138 never gave its Data box an id, so this whole function used to return here (the 1.40 Data rows and the Clear logic were dead code)
 const oldName=get(root,'systemName138')?.value||get(root,'systemName')?.value||'';
 const pending=ctrl.pendingSystem143={
  topologyPath:s.topologyPath138||'',trajectoryPath:s.trajectoryPath138||'',
  topologyDisplayName:'',trajectoryDisplayName:'',topologyGeneration:0,trajectoryGeneration:0
 };
 box.classList.add('soma-data143');
 box.innerHTML=`<h3>Data</h3>
  <div class="soma-file-row143"><label for="somaTopologyName143">Topology</label><output id="somaTopologyName143"></output><button id="somaTopologyClear143" type="button" class="file-remove" title="Remove the selected topology" aria-label="Remove the selected topology">×</button><button id="somaTopologyLoad143" type="button">Load</button></div>
  <div class="soma-file-row143"><label for="somaTrajectoryName143">Trajectory</label><output id="somaTrajectoryName143"></output><button id="somaTrajectoryClear143" type="button" class="file-remove" title="Remove the selected trajectory" aria-label="Remove the selected trajectory">×</button><button id="somaTrajectoryLoad143" type="button">Load</button></div>
  <input id="somaTopologyFile143" type="file" accept=".pdb,.cif,.mmcif,.gro,.psf,.tpr,.prmtop,.parm7,.mol2" hidden>
  <input id="somaTrajectoryFile143" type="file" accept=".dcd,.xtc,.trr,.nc,.netcdf,.mdcrd,.trj,.lammpstrj,.xyz,.pdb,.gro" hidden>
  <label>System name (optional)<input id="somaSystemName143" class="full" placeholder="System name"></label>
  <button id="somaAddSystem143" class="primary full" type="button">Add System</button>`;
 const name=get(root,'somaSystemName143');name.value=oldName;
 const paint=()=>{
  for(const kind of ['topology','trajectory']){
   const prefix=kind==='topology'?'Topology':'Trajectory';
   const label=pending[kind+'DisplayName']||pending[kind+'Path'].split(/[\\/]/).pop();
   const out=get(root,'soma'+prefix+'Name143');out.textContent=label||'Not selected';out.title=label||'';
   const clear=get(root,'soma'+prefix+'Clear143');if(clear)clear.disabled=!(pending[kind+'Path']||pending[kind+'DisplayName']);   // nothing selected: nothing to remove
  }
  get(root,'somaAddSystem143').disabled=ctrl.systems.length>=4;
 };
 for(const kind of ['topology','trajectory']){
  const prefix=kind==='topology'?'Topology':'Trajectory';
  const file=get(root,'soma'+prefix+'File143'),load=get(root,'soma'+prefix+'Load143'),clear=get(root,'soma'+prefix+'Clear143');
  load.addEventListener('click',()=>file.click(),{signal:ctrl.signal});
  clear.addEventListener('click',()=>{
   pending[kind+'Generation']++;
   file.value='';pending[kind+'Path']='';pending[kind+'DisplayName']='';s[kind+'Path138']='';
   const legacy=get(root,kind+'Path');if(legacy)legacy.value='';
   paint();ctrl.changed();
  },{signal:ctrl.signal});
  file.addEventListener('change',safe(async()=>{
   const chosen=file.files?.[0];if(!chosen)return;
   file.value='';
   const generation=++pending[kind+'Generation'];
   pending[kind+'Path']='';pending[kind+'DisplayName']=chosen.name;s[kind+'Path138']='';paint();
   const reply=await uploadFiles([chosen],ctrl.signal),entry=reply?.files?.[0];
   if(generation!==pending[kind+'Generation'])return;
   if(!entry?.path)throw Error(prefix+' upload did not return a file path');
   pending[kind+'Path']=entry.path;s[kind+'Path138']=entry.path;
   const legacy=get(root,kind+'Path');if(legacy)legacy.value=entry.path;
   if(kind==='topology'&&!name.value)name.value=chosen.name.replace(/\.[^.]+$/,'');
   paint();ctrl.changed();
  }),{signal:ctrl.signal});
 }
 get(root,'somaAddSystem143').addEventListener('click',safe(async()=>{
  if(!pending.topologyPath)throw Error('Topology is required');
  const top=get(root,'topologyPath'),traj=get(root,'trajectoryPath'),legacyName=get(root,'systemName');
  if(top)top.value=pending.topologyPath;if(traj)traj.value=pending.trajectoryPath||'';
  if(legacyName)legacyName.value=name.value.trim();
  await ctrl.load();
  for(const kind of ['topology','trajectory']){
   pending[kind+'Generation']++;
   pending[kind+'Path']='';pending[kind+'DisplayName']='';s[kind+'Path138']='';
   const old=get(root,kind+'Path');if(old)old.value='';
   const input=get(root,'soma'+(kind==='topology'?'Topology':'Trajectory')+'File143');if(input)input.value='';
  }
  name.value='';if(legacyName)legacyName.value='';ctrl.readControls();paint();ctrl.changed();
 }),{signal:ctrl.signal});
 ctrl.paintSomaData143=paint;paint();
}

function installDisplay143(ctrl){
 const root=ctrl.root,s=ctrl.s,panel=get(root,'somaDisplay137');if(!panel)return;
 root.querySelector('.soma-visibility141')?.remove();   // E2: the Sequence / Align / Analysis ON-OFF buttons now live in the Protein ON grid (somato/details.js)
 const settings=make('section','soma-system-display143');settings.id='somaSystemDisplay143';
 settings.append(make('h4','','System display settings'));panel.append(settings);
 const original=ctrl.renderCards.bind(ctrl);
 ctrl.renderCards=(...args)=>{const out=original(...args);renderSystemSettings143(ctrl,settings);ctrl.paintSomaData143?.();return out;};
 renderSystemSettings143(ctrl,settings);
}

function renderSystemSettings143(ctrl,host){
 host.querySelectorAll('.soma-system-settings143').forEach(node=>node.remove());
 for(const sys of ctrl.systems){
  const card=ctrl.root.querySelector(`.system-card[data-id="${CSS.escape(sys.id)}"]`);if(!card)continue;
  const language=card.querySelector('[data-field="language"]'),group=card.querySelector('[data-field="group"]'),selection=card.querySelector('[data-field="selection"]');
  if(!language||!group||!selection)continue;
  language.closest('.two')?.setAttribute('hidden','');
  selection.previousElementSibling?.tagName==='LABEL'&&selection.previousElementSibling.setAttribute('hidden','');
  selection.setAttribute('hidden','');
  const apply=card.querySelector('[data-action="apply"]');if(apply)apply.hidden=true;
  if(!dynamic(sys)){
   card.classList.add('soma-static143');
   card.querySelector('[data-field="dt"]')?.closest('.two')?.setAttribute('hidden','');
   const info=get(card,'frameInfo_'+sys.id);if(info)info.textContent='Static structure';
   const summary=card.querySelector(':scope > small');if(summary)summary.textContent=`${Number(sys.atoms||0).toLocaleString()} atoms / static structure`;
  }
  const item=make('details','soma-system-settings143');item.dataset.systemId=sys.id;
  const summary=make('summary','',sys.name);item.append(summary);
  const fields=make('div','soma-system-fields143');
  const langLabel=make('label','','Selection language'),langSelect=language.cloneNode(true);langSelect.removeAttribute('data-field');langSelect.value=language.value;langLabel.append(langSelect);
  const groupLabel=make('label','','Overlay group'),groupSelect=group.cloneNode(true);groupSelect.removeAttribute('data-field');groupSelect.value=group.value;groupLabel.append(groupSelect);
  const selectionLabel=make('label','','Atom selection'),selectionInput=make('input');selectionInput.className='full';selectionInput.value=selection.value;selectionLabel.append(selectionInput);
  const sync=()=>{language.value=langSelect.value;group.value=groupSelect.value;selection.value=selectionInput.value;};
  for(const input of [langSelect,groupSelect,selectionInput])input.addEventListener('change',sync,{signal:ctrl.signal});
  fields.append(langLabel,groupLabel,selectionLabel);
  const row=make('div','row'),submit=make('button','','Apply / add layer');submit.type='button';submit.addEventListener('click',()=>{sync();apply?.click();},{signal:ctrl.signal});row.append(submit);
  const suggestions=card.querySelector('[data-suggest]');if(suggestions)row.append(suggestions);
  fields.append(row);item.append(fields);host.append(item);
 }
}

// E2: mountDetailTabs143 moved to somato/details.js (tabs Sequence view / Align residues / Analysis; the Timeline is no longer a tab).

function decorateSequences143(ctrl){
 const root=ctrl.root,strips=get(root,'systemSequences');if(!strips)return;
 const selections=ctrl.s.sequenceSelectEnabled143??={};
 for(const row of strips.querySelectorAll('.system-sequence')){
  const id=row.dataset.systemId137;if(!id)continue;row.dataset.systemId=id;
  if(selections[id]==null)selections[id]=!Array.isArray(ctrl.s.sequenceSelected139)||ctrl.s.sequenceSelected139.includes(id);
  const rs=ctrl.sequenceData?.get(id)?.meta?.residue_table?.filter(r=>r.protein)||[];
  for(const [i,button] of [...row.querySelectorAll('.sequence [data-strip-index]')].entries()){
   const r=rs[i];if(!r)continue;
  }
  const select=row.querySelector('.sequence-select139');if(select){
   const enabled=selections[id]!==false;select.textContent='Select '+(enabled?'ON':'OFF');select.classList.toggle('active',enabled);select.setAttribute('aria-pressed',String(enabled));
   select.onclick=()=>{
    selections[id]=!enabled;
    const set=new Set(ctrl.s.sequenceSelected139||ctrl.systems.map(x=>x.id));
    selections[id]?set.add(id):set.delete(id);ctrl.s.sequenceSelected139=[...set];
    ctrl.s.sequenceSelectAll139=ctrl.s.sequenceSelected139.length===ctrl.systems.length;
    decorateSequences143(ctrl);ctrl.requestFrame().catch(e=>toast(e.message));ctrl.changed();
   };
  }
 }
 ctrl.paintAlignment143?.();
}

function installSequence143(ctrl){
 const root=ctrl.root,strips=get(root,'systemSequences');if(!strips)return;
 const all=get(root,'somaSequenceAll138');if(all){all.onclick=null;all.remove();}
 ctrl.s.sequenceSelectEnabled143??={};
 const old=ctrl.sequenceFor.bind(ctrl);ctrl.sequenceFor=id=>{
  // a frame that finishes during a drag must not rebuild the strip under the pointer: redo it once after the drag ends
  if(ctrl.selection?.dragging){ctrl.selection.afterDrag=()=>ctrl.sequenceFor(id);return;}
  const result=old(id);decorateSequences143(ctrl);return result;};
 decorateSequences143(ctrl);
 // E4: the one 3D pick (replaces somato.js's initial onPick and the old wrapper that toggled twice)
 ctrl.viewer.onPick=(picked,event)=>{
  if(!picked)return;
  ctrl.s.focus=picked.id;
  if(Number.isInteger(picked.residue)){
   const r=ctrl.sequenceData?.get(picked.id)?.meta?.residue_table?.[picked.residue];
   if(r)ctrl.selection.pickResidue(picked.id,r,event);
  }
  ctrl.changed();
 };
}

function pairResidues143(reference,target){
 const n=reference.length,m=target.length,matched=Array(n).fill(null),insertions=Array.from({length:n+1},()=>[]);
 // Bounded dynamic programming aligns each chain by amino-acid sequence while
 // retaining the original residue objects and their actual auth numbering.
 if(n*m>4_000_000){
  for(let i=0;i<Math.min(n,m);i++)matched[i]=i;
  for(let j=n;j<m;j++)insertions[n].push(j);
  return {matched,insertions};
 }
 const width=m+1,trace=new Uint8Array((n+1)*width),gap=-2;
 let previous=new Int32Array(width),current=new Int32Array(width);
 for(let j=1;j<=m;j++){previous[j]=gap*j;trace[j]=3;}
 for(let i=1;i<=n;i++){
  current[0]=gap*i;trace[i*width]=2;
  for(let j=1;j<=m;j++){
   const diagonal=previous[j-1]+(reference[i-1].one===target[j-1].one?2:-1);
   const up=previous[j]+gap,left=current[j-1]+gap;
   if(diagonal>=up&&diagonal>=left){current[j]=diagonal;trace[i*width+j]=1;}
   else if(up>=left){current[j]=up;trace[i*width+j]=2;}
   else{current[j]=left;trace[i*width+j]=3;}
  }
  [previous,current]=[current,previous];
 }
 let i=n,j=m;
 while(i||j){
  const direction=trace[i*width+j];
  if(direction===1){matched[i-1]=j-1;i--;j--;}
  else if(direction===2)i--;
  else if(direction===3){insertions[i].unshift(j-1);j--;}
  else throw Error('Invalid residue alignment');
 }
 return {matched,insertions};
}

export function alignResidueRows143(rowsBySystem){
 const ids=Object.keys(rowsBySystem),chains=[...new Set(ids.flatMap(id=>(rowsBySystem[id]||[]).map(r=>r.chain||'_')))];
 const columns=[];
 for(const chain of chains){
  const groups=Object.fromEntries(ids.map(id=>[id,(rowsBySystem[id]||[]).filter(r=>(r.chain||'_')===chain)]));
  const referenceId=ids.find(id=>groups[id].length);if(!referenceId)continue;
  const reference=groups[referenceId],pairs=Object.fromEntries(ids.map(id=>[id,id===referenceId?
   {matched:reference.map((_,i)=>i),insertions:Array.from({length:reference.length+1},()=>[])}:
   pairResidues143(reference,groups[id])]));
  for(let pos=0;pos<=reference.length;pos++){
   const inserted=Math.max(...ids.map(id=>pairs[id].insertions[pos].length));
   for(let slot=0;slot<inserted;slot++){
    const column={};for(const id of ids){const index=pairs[id].insertions[pos][slot];column[id]=index==null?null:groups[id][index];}
    columns.push(column);
   }
   if(pos===reference.length)break;
   const column={};for(const id of ids){const index=pairs[id].matched[pos];column[id]=index==null?null:groups[id][index];}
   columns.push(column);
  }
 }
 return columns;
}

function buildAlignment143(ctrl,host){
 const systems=ctrl.systems,bySystem={};
 for(const sys of systems)bySystem[sys.id]=ctrl.sequenceData?.get(sys.id)?.meta?.residue_table?.filter(r=>r.protein)||[];
 const signature=JSON.stringify(systems.map(sys=>[sys.id,bySystem[sys.id].map(r=>[residueKey(r),r.one])]));
 if(host.dataset.alignmentSignature143===signature)return;
 host.dataset.alignmentSignature143=signature;host.replaceChildren();
 const aligned=alignResidueRows143(bySystem);
 ctrl.alignmentMap143={columns:aligned.map((row,column)=>{
  const mapped={column};for(const sys of systems){const r=row[sys.id];mapped[sys.id]=r?{chain:r.chain||'_',resid:Number(r.auth),icode:r.ins||''}:null;}return mapped;
 })};
 if(!aligned.length){host.append(make('small','muted','Load a protein structure to align residues.'));return;}
 for(const sys of systems){
  const row=make('div','soma-align-system143');row.dataset.systemId=sys.id;
  const title=make('div','sequence-title'),label=make('b','',sys.name),clear=make('button','','Clear selection');clear.type='button';clear.dataset.clearAlignment143='';title.append(label,clear);row.append(title);
  const strip=make('div','sequence soma-alignment-strip143');
  for(const [column,entry] of aligned.entries()){
   const residue=entry[sys.id];
   if(!residue){const gap=make('span','soma-alignment-gap143','–');gap.title='Gap';strip.append(gap);continue;}
   const button=make('button','residue',residue.one||'X');button.type='button';button.dataset.alignColumn143=String(column);
   button.title=`${residueKey(residue)} ${residue.name||''}`;strip.append(button);
  }
  row.append(strip);host.append(row);
 }
}

function installAlignment143(ctrl){
 const root=ctrl.root,box=root.querySelector('.alignment-strip-panel110');if(!box)return;
 box.querySelector('.sequence-title b').textContent='Align residues';
 const rows=make('div','soma-align-rows143');rows.id='somaAlignRows143';box.querySelector('.sequence-title')?.after(rows);
 const paint=()=>{
  buildAlignment143(ctrl,rows);
  for(const row of rows.querySelectorAll('.soma-align-system143')){
   const selected=ctrl.selection.get(row.dataset.systemId);
   for(const button of row.querySelectorAll('[data-align-column143]')){
    const mapped=ctrl.alignmentMap143?.columns[Number(button.dataset.alignColumn143)]?.[row.dataset.systemId];
    const active=!!mapped&&selected.has(residueKey({chain:mapped.chain,auth:mapped.resid,ins:mapped.icode}));
    button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));
   }
  }
 };
 const keyAt=(sid,col)=>{const m=ctrl.alignmentMap143?.columns[col]?.[sid];return m&&Number.isInteger(m.resid)?residueKey({chain:m.chain,auth:m.resid,ins:m.icode}):null;};
 const sidOfEl=el=>el?.closest?.('.soma-align-system143')?.dataset.systemId;
 // Gap spans are not cells; a drag across a Gap simply skips it.  Each row is a System, so the cell carries its sid.
 bindPointerSelect(rows,{selection:ctrl.selection,signal:ctrl.signal,
  cellAt:el=>{const b=el?.closest?.('[data-align-column143]');if(!b)return null;const sid=sidOfEl(b),col=Number(b.dataset.alignColumn143),key=keyAt(sid,col);return key?{sid,index:col,key}:null;},
  range:(a,b)=>{const o=[];for(let c=Math.min(a.index,b.index);c<=Math.max(a.index,b.index);c++){const k=keyAt(a.sid,c);if(k)o.push(k)}return o;}});
 rows.addEventListener('click',e=>{const clear=e.target.closest('[data-clear-alignment143]');if(clear){const id=sidOfEl(clear);if(id)ctrl.selection.clear(id);}},{signal:ctrl.signal});
 ctrl.selection.subscribe({paint:(sid,set)=>{if(!rows.isConnected)return;for(const row of rows.querySelectorAll('.soma-align-system143')){if(row.dataset.systemId!==sid)continue;for(const b of row.querySelectorAll('[data-align-column143]')){const k=keyAt(sid,Number(b.dataset.alignColumn143)),on=!!k&&set.has(k);b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));}}}});
 // Explicit Fit: pairs come from the columns selected in this panel (union over Systems), never from the Focus selection of another tab.
 const bar=make('div','soma-align-fit143');bar.innerHTML='<button type="button" data-fit-apply>Fit on selected residues</button><button type="button" data-fit-reset>Reset alignment</button><small data-fit-note>Select at least 3 non-collinear residues, then Apply. Unselected chains (e.g. F, G of the heptamer) are not used for the fit but move with the same rigid transform.</small>';rows.before(bar);
 const s=ctrl.s,note=bar.querySelector('[data-fit-note]');
 ctrl.alignPairs143=(refId,tgtId)=>{const cols=s.alignColumns143;if(!cols?.length||!ctrl.alignmentMap143)return null;const out=[];for(const c of cols){const m=ctrl.alignmentMap143.columns[c],a=m?.[refId],b=m?.[tgtId];if(a&&b)out.push({ref:a.chain+':'+a.resid+a.icode,mob:b.chain+':'+b.resid+b.icode});}return out;};
 bar.querySelector('[data-fit-apply]').onclick=async()=>{const cols=[];(ctrl.alignmentMap143?.columns||[]).forEach((m,c)=>{for(const sys of ctrl.systems){const k=keyAt(sys.id,c);if(k&&ctrl.selection.get(sys.id).has(k)){cols.push(c);break;}}});if(cols.length<3){note.textContent='Select at least 3 residues in Align residues first ('+cols.length+' selected).';return;}s.alignColumns143=cols;s.align=true;s.hidden=false;try{await ctrl.requestFrame();const f=ctrl.lastFit143||{},t=Object.entries(f).filter(([,v])=>v.mode==='pairs'&&v.matched).map(([id,v])=>(ctrl.systems.find(x=>x.id===id)?.name||id)+': '+v.matched+' pairs, RMSD '+v.rmsdBefore.toFixed(2)+' -> '+v.rmsdAfter.toFixed(2)+' A');note.textContent=t.length?t.join(' | '):'Fit applied.';}catch(e){note.textContent='Alignment failed: '+e.message;}};
 bar.querySelector('[data-fit-reset]').onclick=async()=>{s.alignColumns143=null;note.textContent='Alignment reset to the Fit reference range setting.';await ctrl.requestFrame();};
 ctrl.paintAlignment143=paint;paint();
}

function installStaticTime143(ctrl){
 const root=ctrl.root,s=ctrl.s,oldUpdate=ctrl.updateFrame.bind(ctrl);
 const empty=get(root,'emptyView'),emptyHTML=empty?.innerHTML,viewNote=get(root,'viewNote'),viewNoteText=viewNote?.textContent;
 ctrl.setTimeline=()=>{
  const systems=ctrl.systems.filter(dynamic),timeMode=s.timeMode||'overlap';
  if(!systems.length)ctrl.timeline={start:0,end:0,step:1,available:false};
  else{
   const starts=systems.map(x=>Number(x.t0)),ends=systems.map(x=>Number(x.t0)+(Number(x.frames)-1)*Number(x.dt));
   const start=timeMode==='union'?Math.min(...starts):Math.max(...starts),end=timeMode==='union'?Math.max(...ends):Math.min(...ends);
   ctrl.timeline={start,end,step:Math.min(...systems.map(x=>Number(x.dt))),available:end>=start};
  }
  const t=ctrl.timeline;if(t.available)s.time=Math.max(t.start,Math.min(t.end,Number(s.time)||0));else s.time=0;
  const slider=get(root,'timeSlider'),value=get(root,'timeValue'),info=get(root,'timelineInfo');
  if(slider){slider.min=String(t.start);slider.max=String(Math.max(t.start,t.end));slider.step=String(t.step);slider.value=String(s.time);slider.disabled=!systems.length||!t.available;}
  if(value){value.value=String(s.time);value.disabled=!systems.length||!t.available;}
  for(const id of ['playPause','previousFrame','nextFrame','timeMode']){const control=get(root,id);if(control)control.disabled=!systems.length||!t.available||(id==='playPause'&&t.end<=t.start);}
  const renderStart=get(root,'renderStart'),renderEnd=get(root,'renderEnd');if(renderStart)renderStart.value=String(t.start);if(renderEnd)renderEnd.value=String(Math.max(t.start,t.end));
  if(info)info.textContent=!systems.length?'Static structures have no time axis.':t.available?`${t.start.toFixed(2)} – ${t.end.toFixed(2)} ps | frame interval ${t.step.toFixed(3)} ps`:'No common time interval. Choose Union interval.';
  root.classList.toggle('soma-static-only143',!systems.length);
 };
 ctrl.updateFrame=async(time,generation)=>{
  try{await oldUpdate(time,generation);}catch(error){
   if(/Empty selection/i.test(String(error?.message))){
    ctrl.viewer.clearModels();ctrl.viewer.request?.();
    if(empty){empty.hidden=false;empty.textContent='No protein atoms for the current display filter. Use Display to choose another component.';}
    return;
   }
   throw error;
  }
  if(empty&&empty.innerHTML!==emptyHTML)empty.innerHTML=emptyHTML;
  for(const sys of ctrl.systems){if(dynamic(sys))continue;
   const info=get(root,'frameInfo_'+sys.id);if(info)info.textContent='Static structure';
   for(const mesh of ctrl.viewer.models||[])if((mesh.meta?.baseId||mesh.meta?.id)===sys.id)mesh.meta.name=sys.name;
  }
  if(viewNote)viewNote.textContent=!ctrl.systems.some(dynamic)?'Coordinates: Å. Static structures have no time axis.':viewNoteText;
  ctrl.viewer.request?.();
 };
 ctrl.setTimeline();
}

export function enhanceSomaTO143(ctrl){
 ctrl.root.classList.add('somato143');
 installData143(ctrl);
 installDisplay143(ctrl);
 mountDetails(ctrl);
 installSequence143(ctrl);
 installAlignment143(ctrl);
 installStaticTime143(ctrl);
 installSomaE2(ctrl);
}
