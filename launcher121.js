// 1.0.24: preserve the original illustration, without animation or cut-up assets.
export function mountLauncher(host,src,onEnter){
 host.replaceChildren();const scene=document.createElement('section');scene.className='original-launcher121';
 const art=document.createElement('div');art.className='original-art121';
 const image=document.createElement('img');image.src=src;image.alt='IkkiTosen: ShowGN on the left, SomaTO on the right';image.draggable=false;art.append(image);
 let busy=false;const buttons=[];
 for(const [name,id] of [['ShowGN','showgun'],['SomaTO','somato']]){
  const b=document.createElement('button');b.id=id==='showgun'?'enterShowGUN':'enterSomaTO';b.className='original-entry121 '+id;b.setAttribute('aria-label','Open '+name);b.title='Open '+name;
  b.onclick=async()=>{if(busy)return;busy=true;buttons.forEach(b=>b.disabled=true);try{await onEnter(id)}finally{busy=false;buttons.forEach(b=>b.disabled=false)}};
  buttons.push(b);art.append(b);
 }
 const hint=document.createElement('div');hint.className='launcher-hint135';hint.textContent='SELECT WORKSPACE';art.append(hint);
 scene.append(art);host.append(scene);
 return {get ready(){return image.complete},time:0,dispose(){buttons.forEach(b=>b.onclick=null);scene.remove();}};
}
// Switching is immediate; no racing timelines, diagonal wipes or title overlays.
export function transitionStill(){return null}
export function finishTransition(){}
