// R10.2 D21: tell once per browser session that the lipid data of the demo are reduced (22 recorded atoms per lipid; tails partly missing).
import {notify} from './notify.js';
const KEY='ikki.lipidNoticeShown';
export function installLipidNotice(){
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('button');if(!b||!/^Lipid\b/.test(b.textContent.trim()))return;
    setTimeout(()=>{if(!/^Lipid ON/.test(b.textContent.trim()))return;
      try{if(sessionStorage.getItem(KEY))return;sessionStorage.setItem(KEY,'1');}catch{}
      notify.info('Reduced lipid data: hydrocarbon tails are not fully included (22 recorded atoms per lipid). This is a data-set limitation, not a rendering error.',{key:'lipid-reduced'});
    },300);
  },true);
}

// R10.2 D17: Video export is not part of the web demo; the click is intercepted (capture phase) so no render/export work starts.
export function installVideoExportNotice(){
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('button');if(!b||!/^(Render and export|Render movie|Export video)/i.test(b.textContent.trim()))return;
    e.preventDefault();e.stopImmediatePropagation();
    window.DEMO_R5?.unavailable('Video export','Video export requires the full IkkiTosen application.');
  },true);
}
