import {preferences120} from './storage120.js';
/* Procedural launcher: independent vector actors, real CA backbones, no cut-up
   bitmap, texture slicing, cumulative transforms or foreground aura masks. */
const AA='ACDEFGHIKLMNPQRSTVWY',TAU=Math.PI*2;
const proteinURL=new URL('./assets/protein_backbones120.json',import.meta.url);
function rng(seed){return()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);}
function svgActors(){return `<svg class="actors120" viewBox="0 0 1600 900" aria-hidden="true">
<defs><linearGradient id="armor120" x1="0" y1="0" x2="1" y2=".3"><stop stop-color="#040711"/><stop offset=".7" stop-color="#101521"/><stop offset="1" stop-color="#544072"/></linearGradient><linearGradient id="horse120" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#040a15"/><stop offset=".65" stop-color="#092433"/><stop offset="1" stop-color="#38728a"/></linearGradient></defs>
<g class="warrior120" transform="translate(210 172) scale(1.02)" fill="url(#armor120)" stroke="#9c7ccc" stroke-width="1.35" stroke-linejoin="round">
<path d="M198 480 L165 590 L155 624 L209 626 L234 575 L250 507 L270 591 L277 626 L329 626 L318 579 L305 477Z"/>
<path d="M190 307 Q154 330 144 408 L111 487 L143 505 L191 446 L207 380Z"/>
<path d="M291 303 Q327 308 347 348 L354 446 L336 503 L302 494 L315 432 L286 376Z"/>
<path d="M179 384 L166 448 L139 489 L190 507 L224 473 L222 514 L271 517 L282 476 L312 504 L351 483 L309 405Z"/>
<path d="M182 286 Q233 267 287 289 L312 340 L305 419 Q241 437 180 414 L170 340Z"/>
<path d="M167 298 L126 307 L118 338 L175 355 L190 333Z M295 296 L334 311 L357 343 L304 358 L283 330Z"/>
<path d="M203 264 L205 232 L191 218 L180 218 L169 201 L184 186 Q176 162 187 146 L246 127 L281 162 L276 218 L254 247 L262 273Z"/>
<path d="M178 157 Q186 96 244 102 Q297 104 309 160 L299 198 L279 179 L199 179 L178 193 L158 180Z"/>
<path d="M182 176 L176 217 L189 257 L222 268 L234 244 L209 232 L204 193Z M276 179 L302 189 L304 233 L277 263 L254 249 L265 215Z"/>
<path d="M240 111 C222 93 208 50 222 26 Q226 69 246 80 Q266 71 277 34 Q286 79 256 112Z" fill="#141021"/>
<path d="M178 180 Q239 163 301 185" fill="none" stroke="#c2a4e4" stroke-width="2.5"/>
<g fill="none" stroke="#78648e" stroke-width="1.8">
<path d="M178 338 Q242 354 309 341 M179 359 Q244 377 310 362 M180 381 Q242 398 307 384 M181 404 Q245 423 304 405"/>
<path d="M129 317 L178 335 M123 328 L174 348 M305 319 L339 332 M302 334 L350 346"/>
<path d="M167 445 L208 456 M154 467 L196 481 M228 457 L272 460 M226 484 L277 488 M293 446 L326 463 M304 471 L338 484"/>
<path d="M192 541 L222 551 M184 565 L215 574 M281 546 L307 545 M285 572 L315 570"/>
</g><g fill="#b893d9" stroke="none">${Array.from({length:9},(_,i)=>`<circle cx="${194+i*12}" cy="332" r="1.4"/>`).join('')}</g>
<path d="M185 207 L200 210" stroke="#bdacd1" stroke-width="1.5" fill="none"/>
</g>
<g id="horseActor120" transform="translate(975 282)" stroke="#75c9df" stroke-width="1.2" fill="url(#horse120)" stroke-linejoin="round">
<path id="tail120" d="M78 95 Q23 32 4 122 Q23 110 39 148 Q41 112 92 119Z"/>
<path id="legBackA120" class="horse-leg120"/><path id="legFrontA120" class="horse-leg120"/>
<path d="M77 77 Q121 42 210 63 Q240 72 259 53 L290 6 L315 7 L324 47 L306 92 Q292 125 256 128 Q224 154 180 139 L100 134 Q70 125 65 105Z"/>
<path d="M242 79 Q251 28 280 -8 L309 -19 L333 -10 L356 24 L352 47 L334 56 L311 39 L300 88 L280 111Z"/>
<path d="M293 -11 L289 -49 L306 -28 L315 -9 M311 -11 L322 -37 L331 -12"/>
<path d="M270 1 Q236 15 229 69 L245 83 Q260 37 296 -13Z" fill="#0e2639"/>
<path id="legBackB120" class="horse-leg120"/><path id="legFrontB120" class="horse-leg120"/>
<path d="M94 82 Q159 60 226 85 M118 132 Q185 155 236 118 M277 15 Q268 55 259 73" fill="none" stroke="#427f98"/>
<path d="M323 6 L330 7" stroke="#cafbff" stroke-width="2.5"/><path d="M344 38 L349 37" stroke="#b7edf7"/>
</g></svg>`;}
export function mountLauncher(host,_image,onEnter){
 host.innerHTML=`<section class="launcher120"><canvas class="ambient120" aria-hidden="true"></canvas>${svgActors()}<div class="home-title120">IKKITOSEN</div><div class="home-divider120"></div><button id="enterShowGUN" class="enter120 enter-showgun120"><span>ShowGN</span></button><button id="enterSomaTO" class="enter120 enter-somato120"><span>SomaTO</span></button><div class="motion-controls120"><button data-motion="dynamic">Dynamic</button><button data-motion="static">Statics</button></div></section>`;
 const scene=host.firstElementChild,canvas=scene.querySelector('canvas'),ctx=canvas.getContext('2d'),abort=new AbortController(),signal=abort.signal;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),rand=rng(120);let paused=reduced.matches||preferences120.getItem('ikki-motion120')==='static',closed=false,time=0,last=0,raf=0,backbones=[],ready=true;
 const columns=Array.from({length:29},(_,i)=>({x:30+i*25,offset:rand()*900,speed:13+rand()*12,phase:rand()*TAU}));
 const positions=[[80,235,40],[190,510,56],[325,200,43],[651,270,50],[684,500,46],[150,350,42],[620,667,37],[67,678,42],[326,679,29],[719,173,25]];
 const dust=Array.from({length:90},()=>({x:rand()*1600,y:rand()*900,s:.5+rand()*1.1,p:rand()*TAU}));
 const drawProtein=(cx,cy,size,phase,alpha,index,cool=false)=>{
  const model=backbones[index%Math.max(backbones.length,1)];if(!model?.length)return;
  const c=Math.cos(phase),s=Math.sin(phase);ctx.save();ctx.translate(cx,cy);ctx.globalAlpha=alpha;ctx.lineCap='round';ctx.lineJoin='round';
  for(const segment of model){
   if(segment.length<2)continue;
   for(let j=1;j<segment.length;j++){const a=segment[j-1],b=segment[j],z=(a[2]*c-a[0]*s+b[2]*c-b[0]*s)/2;
    ctx.strokeStyle=!cool?`hsl(${265+z*13} 60% ${54+z*16}%)`:`hsl(${188+z*12} 63% ${60+z*12}%)`;
    ctx.lineWidth=Math.max(.7,size*.042*(1+.25*z));ctx.beginPath();ctx.moveTo((a[0]*c+a[2]*s)*size,-a[1]*size);ctx.lineTo((b[0]*c+b[2]*s)*size,-b[1]*size);ctx.stroke();}
  }ctx.restore();
 };
 const leg=(id,hx,hy,phase,front,near)=>{
  const a=Math.sin(phase),b=Math.cos(phase),knee=[hx+(front?26:-22)+a*42,hy+49-Math.max(0,b)*21],hoof=[hx+a*77+(front?16:-12),hy+127-Math.max(0,b)*70];
  const p=scene.querySelector('#'+id);p.setAttribute('d',`M ${hx-11} ${hy-6} Q ${knee[0]-15} ${knee[1]-8} ${knee[0]-4} ${knee[1]+8} L ${hoof[0]-8} ${hoof[1]-5} L ${hoof[0]-14} ${hoof[1]+8} L ${hoof[0]+10} ${hoof[1]+8} L ${hoof[0]+4} ${hoof[1]-6} L ${knee[0]+11} ${knee[1]} Q ${hx+29} ${hy+20} ${hx+14} ${hy-9} Z`);p.style.opacity=near?'1':'.4';
 };
 function draw(){
  if(closed||!ctx)return;ctx.setTransform(canvas.width/1600,0,0,canvas.height/900,0,0);ctx.clearRect(0,0,1600,900);ctx.fillStyle='#050913';ctx.fillRect(0,0,1600,900);
  for(const [cx,color] of [[415,'116,69,183'],[1190,'18,155,186']]){const g=ctx.createRadialGradient(cx,415,35,cx,415,510);g.addColorStop(0,`rgba(${color},.23)`);g.addColorStop(.6,`rgba(${color},.07)`);g.addColorStop(1,`rgba(${color},0)`);ctx.fillStyle=g;ctx.fillRect(cx-520,0,1040,900);}
  // Receding AA columns: only the 20 canonical amino-acid letters, never digits.
  ctx.save();ctx.beginPath();ctx.rect(0,95,785,705);ctx.clip();ctx.transform(1,-.09,-.10,1,0,60);ctx.font='13px ui-monospace,monospace';
  for(const [i,col] of columns.entries())for(let j=0;j<28;j++){const y=((col.offset+time*col.speed+j*22)%1000)-100;const light=.08+.2*Math.pow((1+Math.sin(time*.8+j*.43+col.phase))/2,5);ctx.fillStyle=`rgba(189,151,232,${light})`;ctx.fillText(AA[(i*13+j*7)%20],col.x,y);}
  ctx.restore();
  // Aura is drawn on this background canvas, below the untransformed samurai.
  ctx.save();ctx.globalCompositeOperation='screen';
  for(let i=0;i<11;i++){ctx.strokeStyle=`rgba(155,85,228,${.035+i*.003})`;ctx.lineWidth=7+i*1.7;ctx.beginPath();for(let j=0;j<160;j++){const a=j/159*TAU,r=150+i*7+Math.sin(a*4+time*.7+i)*12,x=460+Math.cos(a)*r*.82,y=470+Math.sin(a)*r*1.2;j?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}ctx.restore();
  positions.forEach(([x,y,size],i)=>drawProtein(x,y,size,.45+i*.54+Math.sin(time*.25+i)*.055,.48+.23*Math.sin(time*.43+i)**2,i));
  // Endless film: complete panels, contents and perforations move as a unit.
  ctx.save();ctx.beginPath();ctx.rect(814,535,772,208);ctx.clip();const travel=time*39,first=Math.floor(travel/190),advance=travel-first*190;
  for(let i=-1;i<6;i++){const x=817+i*190-advance,y=556+Math.sin((x-815)/650)*35;ctx.save();ctx.translate(x,y);ctx.transform(1,-.12,0,1,0,0);
   ctx.fillStyle='rgba(10,43,59,.6)';ctx.strokeStyle='rgba(74,169,192,.45)';ctx.lineWidth=1;ctx.fillRect(0,0,181,132);ctx.strokeRect(0,0,181,132);
   for(let q=8;q<181;q+=19){ctx.fillStyle='rgba(75,156,178,.36)';ctx.fillRect(q,6,9,4);ctx.fillRect(q,121,9,4);}
   drawProtein(90,65,48,(i+first)*.68,.85,Math.abs(i+first+12),true);ctx.restore();}
  const scan=ctx.createLinearGradient(800,0,1600,0);scan.addColorStop(0,'#050913');scan.addColorStop(.06,'transparent');scan.addColorStop(.91,'transparent');scan.addColorStop(1,'#050913');ctx.fillStyle=scan;ctx.fillRect(810,530,790,230);ctx.restore();
  // Quiet trajectory trace, subordinate to the actual horse and film.
  ctx.strokeStyle='rgba(85,190,212,.28)';ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<350;i++){const x=1190+i,y=219+Math.sin(i*.045-time)*8+Math.sin(i*.11-time*.7)*3;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();
  for(const p of dust){const y=(p.y-time*(2+p.s)+1800)%900;ctx.fillStyle=p.x<800?'rgba(185,140,240,.24)':'rgba(122,218,235,.24)';ctx.fillRect(p.x+Math.sin(time*.2+p.p)*4,y,p.s,p.s);}
  const cycle=time*5.5;leg('legBackA120',103,126,cycle+.8,false,false);leg('legFrontA120',244,116,cycle+3.2,true,false);leg('legBackB120',90,126,cycle,false,true);leg('legFrontB120',229,125,cycle+2.4,true,true);
  scene.querySelector('#horseActor120').setAttribute('transform',`translate(975 ${282+Math.sin(cycle*2)*3})`);
  scene.querySelector('#tail120').setAttribute('d',`M78 95 Q${25+Math.sin(cycle)*9} ${31+Math.sin(cycle+1)*7} 0 ${122+Math.sin(cycle)*9} Q23 111 39 148 Q41 112 92 119Z`);
 }
 function resize(){const r=scene.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.75);canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));draw();}
 function tick(ms){if(closed)return;raf=requestAnimationFrame(tick);if(paused||document.hidden){last=0;return;}if(last&&ms-last<33)return;time+=last?Math.min(.066,(ms-last)/1000):0;last=ms;draw();}
 function setPaused(value){paused=!!value;last=0;scene.classList.toggle('static120',paused);scene.querySelectorAll('[data-motion]').forEach(b=>{const on=(b.dataset.motion==='static')===paused;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});draw();}
 scene.querySelectorAll('[data-motion]').forEach(b=>b.addEventListener('click',()=>{setPaused(b.dataset.motion==='static');preferences120.setItem('ikki-motion120',paused?'static':'dynamic')},{signal}));
 scene.querySelector('#enterShowGUN').addEventListener('click',()=>onEnter('showgun'),{signal});scene.querySelector('#enterSomaTO').addEventListener('click',()=>onEnter('somato'),{signal});
 reduced.addEventListener('change',e=>setPaused(e.matches),{signal});
 fetch(proteinURL,{signal}).then(r=>{if(!r.ok)throw Error('backbone asset');return r.json()}).then(d=>{if(closed)return;backbones=d.backbones;draw()}).catch(e=>{if(e.name!=='AbortError')console.warn('Launcher backbone unavailable',e.message)});
 const observer=new ResizeObserver(resize);observer.observe(scene);resize();setPaused(paused);raf=requestAnimationFrame(tick);
 return {get ready(){return ready},get time(){return time},get paused(){return paused},setPaused,dispose(){closed=true;ready=false;abort.abort();cancelAnimationFrame(raf);observer.disconnect();backbones=[];canvas.width=canvas.height=1;}};
}
export function transitionStill(target){
 const n=document.createElement('div');n.className='transition120 to-'+target;n.dataset.started=performance.now();n.setAttribute('aria-hidden','true');
 n.innerHTML=`<div class="transition-slit120"></div><div class="transition-grain120"></div><div class="transition-word120"><small>IKKITOSEN</small><b>${target==='showgun'?'ShowGN':'SomaTO'}</b><span class="transition-track120"></span></div>`;
 document.body.append(n);requestAnimationFrame(()=>n.classList.add('on'));return n;
}
export function finishTransition(n){if(!n||n.dataset.finishing)return;n.dataset.finishing='1';const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;setTimeout(()=>{n.classList.add('out');setTimeout(()=>n.remove(),reduced?25:420)},reduced?0:Math.max(0,650-(performance.now()-Number(n.dataset.started))));}
