/* Illustration-led animation, not a full-frame movie or a replacement diagram.
   Logo, figure silhouette, horizon and launch labels remain on their original
   pixel coordinates. Only separate emission masks, real film texture and
   background text move. All resources are local. */
const W=1536,H=864,AA='ACDEFGHIKLMNPQRSTVWY';
const asset=name=>new URL('./assets/'+name,import.meta.url).href;
const loadImage=name=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Launcher asset unavailable: '+name));i.src=asset(name);});
const mix=(a,b,t)=>a+(b-a)*t;
const xs=[810,850,900,1000,1100,1200,1300,1400,1470,1495],top=[452,445,440,428,416,397,375,348,316,304],bottom=[473,486,499,521,526,516,487,448,402,365];
function interp(a,x){let j=0;while(j<xs.length-2&&x>xs[j+1])j++;return mix(a[j],a[j+1],(x-xs[j])/(xs[j+1]-xs[j]));}
const proteins=[[33,343,32,40],[142,456,82,98],[88,565,34,42],[191,556,34,47],[237,484,29,38],[348,366,54,63],[276,459,30,35],[279,178,30,48],[227,220,34,51],[85,641,32,41],[52,695,35,49],[15,549,38,65],[163,681,37,44],[211,626,28,47]];
function random(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
export function mountLauncher(host,imageURL,onEnter){
 host.innerHTML=`<section class="launcher113"><div class="illustration113"><img class="art113" src="${asset('launcher_scene113.webp')}" alt="IkkiTosen: purple ShowGN samurai and cyan SomaTO horse"><canvas class="motion113" aria-hidden="true"></canvas><button id="enterShowGUN" class="launch-target113 purple113" aria-label="Enter ShowGN"><span class="sr-only113">Enter ShowGN</span></button><button id="enterSomaTO" class="launch-target113 cyan113" aria-label="Enter SomaTO"><span class="sr-only113">Enter SomaTO</span></button><button class="pause113">Pause motion</button></div></section>`;
 const stage=host.querySelector('.illustration113'),canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d'),pause=host.querySelector('.pause113'),reduced=matchMedia('(prefers-reduced-motion: reduce)'),rand=random(970421);let closed=false,ready=false,paused=reduced.matches,time=0,last=0,raf=0,px=0,py=0,tx=0,ty=0,images=null;
 const columns=Array.from({length:16},(_,i)=>({x:58+i*15,y:rand()*790,speed:9+rand()*7,phase:rand()*6,letters:Array.from({length:24},()=>AA[Math.floor(rand()*20)])}));
 const dust=Array.from({length:40},()=>({x:rand()*W,y:rand()*650,s:.45+rand()*.8,v:1+rand()*2,p:rand()*6.28}));
 function dimensions(){const r=stage.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.6);canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));draw();}
 const ro=new ResizeObserver(dimensions);ro.observe(stage);
 function draw(){if(closed||!ctx)return;ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);ctx.clearRect(0,0,W,H);if(!images)return;
  // Data rain is a dim, receding background. Foreground silhouettes are excluded.
  ctx.save();ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(300,0);ctx.lineTo(322,190);ctx.lineTo(253,251);ctx.lineTo(281,320);ctx.lineTo(198,560);ctx.lineTo(0,705);ctx.closePath();for(const [x,y,rx,ry] of proteins){ctx.ellipse(x,y,rx+3,ry+3,0,0,Math.PI*2,true);}ctx.clip('evenodd');
  ctx.font='12px ui-monospace,monospace';ctx.transform(1,.15,-.10,1,0,0);
  for(const c of columns){const cy=(c.y+time*c.speed)%1000-360;for(let j=0;j<c.letters.length;j++){const y=cy+j*19;if(y<0||y>674)continue;ctx.fillStyle=`rgba(183,128,223,${(.02+.12*j/c.letters.length)*(1-c.x/520)})`;ctx.fillText(c.letters[j],c.x,y);}}ctx.restore();
  // Emissive aura comes from the illustration and stays behind the armor mask.
  ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.12+.10*(.5+.5*Math.sin(time*.62));ctx.drawImage(images.aura,Math.sin(time*.39)*1.1,Math.cos(time*.33)*1.2,W,H);
  // Each original protein has its own restrained brightness phase.
  for(let i=0;i<proteins.length;i++){const [x,y,rx,ry]=proteins[i];ctx.globalAlpha=.06+.24*(.5+.5*Math.sin(time*(.42+(i%5)*.055)+i*1.91));ctx.drawImage(images.protein,x-rx,y-ry,rx*2,ry*2,x-rx,y-ry,rx*2,ry*2);}
  ctx.globalAlpha=.10+.09*(.5+.5*Math.sin(time*.8));ctx.drawImage(images.horse,px*.8,py*.6,W,H);ctx.restore();
  // The entire real photographic film texture travels on the original curve.
  // Frame content, divisions AND perforations move together, not merely a shine.
  const tile=images.film,period=195,advance=time*10;
  for(let x=812;x<1493;x+=2){const y=interp(top,x),b=interp(bottom,x),h=b-y,u=((x-1004+advance)%period+period)%period/period,edge=Math.min(1,(x-810)/32,(1495-x)/25);ctx.globalAlpha=Math.max(0,edge)*.96;const src=Math.min(tile.width-2,u*(tile.width-3));ctx.drawImage(tile,src,0,2,tile.height,x,y,2.1,h);}ctx.globalAlpha=1;
  // Highlight travels along the strip, with no full-scene wash or zoom.
  ctx.save();ctx.globalCompositeOperation='screen';for(let i=0;i<3;i++){const x=840+((time*38+i*210)%620),y=interp(top,x),g=ctx.createRadialGradient(x,y,0,x,y,19);g.addColorStop(0,'rgba(121,220,250,.12)');g.addColorStop(1,'rgba(80,188,229,0)');ctx.fillStyle=g;ctx.fillRect(x-19,y-19,38,38);}ctx.restore();
  // The graph axes in the illustration do not move; only a thin trace does.
  ctx.save();ctx.beginPath();ctx.rect(1313,433,220,88);ctx.clip();ctx.globalAlpha=.38;ctx.lineWidth=.7;ctx.strokeStyle='#6bcadd';ctx.beginPath();for(let i=0;i<218;i++){const x=1315+i,y=513-i*.24+Math.sin(i*.24-time*1.5)*4+Math.sin(i*.78-time*.8)*2;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();ctx.restore();
  for(const p of dust){if((p.x>520&&p.x<1010&&p.y<220)||p.y>575)continue;const y=(p.y-time*p.v+2000)%680;ctx.fillStyle=p.x<W/2?`rgba(197,148,242,${.08+.09*Math.sin(time*.7+p.p)**2})`:`rgba(140,224,249,${.06+.09*Math.sin(time*.6+p.p)**2})`;ctx.beginPath();ctx.arc(p.x+Math.sin(time*.2+p.p),y,p.s,0,Math.PI*2);ctx.fill();}
 }
 function tick(ms){if(closed)return;raf=requestAnimationFrame(tick);if(paused||document.hidden){last=ms;return;}if(ms-last<40)return;time+=last?Math.min(.10,(ms-last)/1000):0;last=ms;px+=(tx-px)*.065;py+=(ty-py)*.065;draw();}
 const move=e=>{const r=stage.getBoundingClientRect();tx=(e.clientX-r.left)/r.width-.5;ty=(e.clientY-r.top)/r.height-.5;};stage.addEventListener('pointermove',move,{passive:true});
 const setPaused=v=>{paused=v;pause.textContent=v?'Play motion':'Pause motion';pause.setAttribute('aria-pressed',v);stage.classList.toggle('paused113',v);draw();};pause.onclick=()=>setPaused(!paused);
 for(const [id,target] of [['enterShowGUN','showgun'],['enterSomaTO','somato']]){const b=host.querySelector('#'+id);b.onclick=()=>onEnter(target);b.onpointermove=e=>{const r=b.getBoundingClientRect();b.style.setProperty('--mx',((e.clientX-r.left)/r.width*100)+'%');b.style.setProperty('--my',((e.clientY-r.top)/r.height*100)+'%');};}
 Promise.all([loadImage('launcher_aura113.png'),loadImage('launcher_proteins113.png'),loadImage('launcher_horse113.png'),loadImage('launcher_film113.webp')]).then(([aura,protein,horse,film])=>{if(closed)return;images={aura,protein,horse,film};ready=true;draw();}).catch(e=>{console.warn(e);ready=true;pause.textContent='Motion unavailable';pause.disabled=true;});setPaused(paused);raf=requestAnimationFrame(tick);
 return {get ready(){return ready;},get time(){return time;},setPaused,dispose(){closed=true;cancelAnimationFrame(raf);ro.disconnect();stage.removeEventListener('pointermove',move);images=null;canvas.width=1;canvas.height=1;}};
}
export function transitionStill(target,imageURL){const n=document.createElement('div');n.className='transition113 '+target;n.dataset.started=performance.now();n.innerHTML=`<img src="${asset('launcher_scene113.webp')}" alt=""><div class="transition-shade113"></div>`;document.body.append(n);requestAnimationFrame(()=>n.classList.add('on'));return n;}
export function finishTransition(n){if(!n)return;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;setTimeout(()=>{n.classList.add('out');setTimeout(()=>n.remove(),reduced?20:950);},reduced?0:Math.max(0,1200-(performance.now()-Number(n.dataset.started))));}
