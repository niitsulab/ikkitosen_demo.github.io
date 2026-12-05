// E5 / design 03 6.7: "Send to SomaTO" on the picked row.  Static Systems only, at most 4 (POST /api/somato/from-designs is all-or-nothing).
import {notify} from '../core/notify.js';
import {somatoFromDesigns} from '../core/api.js';
const MAX=4;
export function installHandoff(ctrl){
  const sec=document.getElementById('pickedCount')?.closest('.section'); if(!sec||sec.querySelector('#sendToSomato')) return;
  const row=sec.querySelector('.row'); row?.classList.add('picked-row143');
  const b=Object.assign(document.createElement('button'),{id:'sendToSomato',type:'button',textContent:'Send to SomaTO',title:`Add the picked designs to SomaTO as static systems (at most ${MAX}). No screen change.`});
  row?.append(b);
  const paint=()=>{ const n=ctrl.selected.size; b.disabled=n===0; b.setAttribute('aria-label',n?`Send ${n} picked design${n===1?'':'s'} to SomaTO`:'Send picked designs to SomaTO (pick designs first)'); };
  const r0=ctrl.renderList.bind(ctrl); ctrl.renderList=(...a)=>{ const out=r0(...a); paint(); return out; }; paint();
  b.addEventListener('click',notify.guard(async()=>{
    const ids=[...ctrl.selected], withStruct=ids.filter(id=>(ctrl.byId?.get(id)?.atoms||0)>0);
    const noStruct=ids.length-withStruct.length, use=withStruct.slice(0,MAX), over=withStruct.length-use.length;
    if(!use.length){ notify.warning(`None of the ${ids.length} picked design${ids.length===1?'':'s'} has a structure; only sequences cannot be opened in SomaTO.`,{key:'handoff'}); return; }
    b.disabled=true;
    try{
      const r=await somatoFromDesigns({design_ids:use});
      const why=[]; if(over) why.push(`limit ${MAX}: ${over} not sent`); if(noStruct) why.push(`${noStruct} without a structure`);
      notify[why.length?'warning':'success'](`${r.systems.length} of ${ids.length} picked designs sent to SomaTO as static systems`+(why.length?` (${why.join('; ')})`:''),
        {key:'handoff',action:{label:'Switch to SomaTO',run:()=>document.getElementById('switchButton')?.click()}});
    }finally{ paint(); }
  }),{signal:ctrl.signal});
}
