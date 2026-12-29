import {mountOpeningArt} from './opening_art321.js';
export const OPENING_DELAY_MS=2500;
const safeTarget=t=>['showgun','somato'].includes(t);
function makeScene(host,{settled=false,returnFrom=null,onEnter=null}={}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scene=document.createElement('section');scene.className='ikki-opening321'+(returnFrom?' opening-return321':'');
 scene.setAttribute('aria-label',returnFrom?'Returning to IkkiTosen opening':'IkkiTosen opening');if(returnFrom)scene.dataset.openingReturn=returnFrom;
 const fit=document.createElement('div');fit.className='opening-fit321';const artHost=document.createElement('div');artHost.className='opening-art321';
 const shadow=artHost.attachShadow({mode:'open'});const stylesheet=document.createElement('link');stylesheet.rel='stylesheet';stylesheet.href=new URL('./opening_scene321.css',import.meta.url).href;
 const root=document.createElement('main');root.id='opening';if(settled||reduced||returnFrom)root.classList.add('opening-settled');
 const pre=document.createElement('div');pre.id='previews';root.append(pre);
 shadow.append(stylesheet,root);fit.append(artHost);scene.append(fit);host.append(scene);
 let engine=null,disposed=false,busy=false,checkFrame=0,styleReady=false;
 const buttons=[];
 function sync(){if(disposed)return;let ready=styleReady&&engine?.ready;scene.dataset.openingReady=ready?'true':'false';buttons.forEach(x=>x.disabled=busy||!ready);checkFrame=requestAnimationFrame(sync);}
 function mount(){if(disposed||engine)return;styleReady=true;engine=mountOpeningArt(root,{settled:!!(settled||returnFrom),reduced});if(returnFrom)engine.select(returnFrom,true);}
 stylesheet.addEventListener('load',mount,{once:true});stylesheet.addEventListener('error',()=>{scene.dataset.openingError='stylesheet';},{once:true});
 if(stylesheet.sheet)mount();
 if(!returnFrom){
  for(const [id,name,target] of [['enterShowGUN','Open ShowGN','showgun'],['enterSomaTO','Open SomaTO','somato']]){
   const b=document.createElement('button');b.type='button';b.id=id;b.className='opening-hit321';b.setAttribute('aria-label',name);b.title=name;b.disabled=true;fit.append(b);buttons.push(b);
   b.addEventListener('click',async()=>{
    if(disposed||busy||!engine?.ready)return;
    busy=true;buttons.forEach(x=>x.disabled=true);
    try{await onEnter(target);}finally{if(!disposed){busy=false;buttons.forEach(x=>x.disabled=!engine?.ready);}}
   });
  }
 }
 checkFrame=requestAnimationFrame(sync);
 return {get ready(){return !!(styleReady&&engine?.ready)},get time(){return engine?.elapsed||0},
  begin(target){if(disposed||!safeTarget(target))return null;busy=true;buttons.forEach(x=>x.disabled=true);engine?.select(target);scene.dataset.openingSelection=target;return {cancel(){if(!disposed){engine?.reset();delete scene.dataset.openingSelection;busy=false;buttons.forEach(x=>x.disabled=!engine?.ready);}},finish(){}};},
  dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(checkFrame);engine?.dispose();scene.remove();}
 };
}
export function mountLauncher(host,src,onEnter,options={}){host.replaceChildren();return makeScene(host,{settled:!!options.settled,onEnter});}
export function mountReturnOpening(from){if(!safeTarget(from))return null;const view=makeScene(document.body,{settled:true,returnFrom:from});return {cancel:()=>view.dispose(),finish:()=>view.dispose()};}
export async function waitOpeningDeadline(deadline){let remaining=deadline-performance.now();while(remaining>0){await new Promise(r=>setTimeout(r,remaining));remaining=deadline-performance.now();}}
/* Existing unused legacy transition hooks retained for compatibility. */
export function transitionStill(){return null}
export function finishTransition(){}
