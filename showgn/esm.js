// E5 / design 03 A-1.5 (Rev2 3B): the ESM result area never looks broken.  State text + a Compute button inside the blank area, and the
// ESM-C "allow_remote_code" checkbox (default OFF, explained).  The compute logic itself is untouched (sequence_space140.js emits the state).
import {notify} from '../core/notify.js';
import * as dialogs from '../core/dialogs.js';
const TEXT={
  idle:['Not computed yet','This is normal before the first run. Choose the model and options under Add analysis (left, Analysis tab), then press Compute.'],
  loading:['Computing...','Embedding and projection are running in the background. You can keep working; the plot appears here when it finishes.'],
  empty:['The result contains 0 points','No sequence could be embedded. Check that the target designs have sequences (Analysis target) and that none were skipped as too long, then compute again.'],
  error:['Computation failed','']
};
export function installEsm(ctrl){
  const e=ctrl.esm143; if(!e) return;
  const stage=e.panel.querySelector('.esm-space-stage140'); if(!stage) return;
  const box=document.createElement('div'); box.className='state-block esm-state143'; box.id='esmState143';
  box.innerHTML='<b class="st-title"></b><p class="st-text"></p><div class="st-actions"><button type="button" class="primary st-compute">Compute</button></div>';
  stage.append(box);
  const title=box.querySelector('.st-title'), text=box.querySelector('.st-text'), btn=box.querySelector('.st-compute');
  const paint=(state,message='')=>{
    box.dataset.state=state; e.panel.dataset.esmState=state;
    box.hidden=state==='ready';
    box.setAttribute('role',state==='error'?'alert':'status');
    const [t,x]=TEXT[state]||['',''];
    title.textContent=t; text.textContent=state==='error'?(message||'The computation did not finish.'):x;   // textContent only: server text is not HTML
    btn.hidden=state==='loading'; btn.textContent=state==='error'?'Retry':state==='empty'?'Compute again':'Compute';
  };
  btn.onclick=()=>e.controls.querySelector('#esmCompute140')?.click();
  e.panel.addEventListener('esm-state',ev=>paint(ev.detail.state,ev.detail.message),{signal:ctrl.signal});
  paint(e.state());
  // the state block also covers the case where the canvas has no width yet (hidden tab): nothing is recomputed on resize
  // ---- allow_remote_code
  const s=ctrl.s; s.esmSpace140??={};
  const modelLabel=e.controls.querySelector('#esmModel140')?.closest('label'); if(!modelLabel) return;
  const wrap=document.createElement('div'); wrap.className='esm-remote143';
  wrap.innerHTML='<label class="inline"><input id="esmRemoteCode143" type="checkbox"> Allow model repository code <code>(allow_remote_code)</code></label>'+
    '<small id="esmRemoteNote143">Off by default. ESM-C and some custom Hugging Face models ship Python code that would run on this computer with your account permissions (not a sandbox). Official facebook/esm* models and local folders without .py files do not need it.</small>';
  (modelLabel.nextElementSibling?.id==='esmCustom140'?modelLabel.nextElementSibling:modelLabel).after(wrap);
  const cb=wrap.querySelector('input'), note=wrap.querySelector('small'), model=e.controls.querySelector('#esmModel140');
  cb.checked=s.esmSpace140.allow_remote_code===true;
  const needs=()=>model.value!=='esm2';
  const refresh=()=>{ wrap.classList.toggle('needed',needs()&&!cb.checked); note.dataset.needed=String(needs()&&!cb.checked); };
  model.addEventListener('change',refresh,{signal:ctrl.signal}); refresh();
  cb.addEventListener('change',notify.guard(async()=>{
    if(cb.checked){
      const ok=await dialogs.confirm({title:'Allow external model code?',message:'The selected model repository may contain Python code. It will be downloaded and run on this computer with your OS account permissions. This is not a sandbox. Only allow it for repositories you trust.',confirm:'Allow external code',danger:true});
      if(!ok){ cb.checked=false; refresh(); return; }
    }
    s.esmSpace140.allow_remote_code=cb.checked; refresh(); ctrl.changed();
  }),{signal:ctrl.signal});
}
