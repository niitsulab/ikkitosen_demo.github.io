/* Original user-provided opening, LF SHA f61f27711132a3f552c339543c2801491cb03f5a8e6dc1024aa8e5a1442d0c58. Only lifecycle, embedding and wall-clock selection adapters. */
export function mountOpeningArt(sceneRoot,{settled=false,reduced=false}={}){
const sam=`                                                       3
                                                      53
                                                     66
                                                   287
                                                  597
                                                2797
                                               5997
                                             48996
                                           489984
                    256543               4899972
                 3476652433443331      5899985
              35467344   43  43 342 36999996
             64276 35     52  14 3689999973
           36 286  62     25  36899999973
 274      37  872 36      4679999999963
  499753  6  473  333457899999999985  42
   3899998877777889999999999999863 41  51
     69999999999999999999999753    24  25
       57999999999999997653 245562  42  43
    552 6 24556665543      5666565  23   5
   475538   542            66999464 5554342
  29843674445433333344432  45997466226666663
  75442678997666666553 2345354456654 46666664
 25545899997666666665      156752       123455
   58999997666666665        471  23223333642  3
 48765433222223334544322     4  4796666666876542
54                   2234443234 46876666666666663
           32            334  5226543221    223454
    22    7864        245465   5   2322334446532  1
    5 6556976555444556665464   24 47976666666876654
   62 697896554256666654 462    526687666666666666651
  24  2858765451234443 1365      4566543322    223455
  6    57532 56765333235463      322  2 223344474321
 62    4776466667776436455       343489666666667966664
44      6          25552543452   2766797666666666666665
5       5 454432   4554665542     7666666655443333333443
        38533234544652555         6665432
         7896654234333442         43
        39986666655541
        47765566542`;
const horse=`                                                     2322
                                                  355435765454434
                                            3543 43457875554544664
                                              4677787543456787355662
                                        2345554356754 466788645456463
    223443                                 23567775  667886 4466767885
     12235763223566552            23        2 3564 576888757457588557872
         24677788888785           4542     56224347768888672    23444675
   25678754357878754677754455666533 54554444544456778887772     2333 454
  366677887776565  54  3677788876543344444 454558866656665222332 37
 23 5533356666665522 3788888777756444455554444445787788644      365
   42  3444555433   477888756875685554666454444744444466565
  1   2   2   2    27756886885 3454644777445 47758776566544
              3    475788888565 556566445655 34558866778855654322
            266566577888888776554 44555565645466 565347887656777885
          257654467875 67764         55555 564775 346875468864   346643
    2  46774  556888764444            5565465       2655667667874    47752
   5587673   677643                       33                 35676      6652
     2     2764                                                  4752      4
         2573                                                      5873
       2786                                                         43774
    458743                                                            44 5
   2  3                                                                  2`;
const root=sceneRoot,container=root.querySelector('#previews'),AA='ACDEFGHIKLMNPQRSTVWY',seed=i=>((Math.sin(i*83.42+7)*10000)%1+1)%1,rand=i=>{let v=Math.sin(i*75.137+17)*43758.5453;return v-Math.floor(v)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const W=1200,H=620,grids=[sam,horse].map(s=>s.split('\n'));let elapsed=settled||reduced?16:0,initialElapsed=elapsed,started=performance.now(),scenes=[],observers=[],raf=0,disposed=false;
function build(){observers.forEach(o=>o.disconnect());observers=[];container.innerHTML='';scenes=[];for(let mode=1;mode<2;mode++){let article=document.createElement('article');let effects='<div class="grid"></div><div class="codefield">'+Array.from({length:36},(_,i)=>{let code=Array.from({length:43},(_,j)=>AA[Math.floor(seed(i*47+j+31)*AA.length)]).join('\n');return `<div class="codecol" style="--x:${i*100/36}%;--t:${7+seed(i+70)*7}s;--delay:${-seed(i+44)*14}s;--aa-opacity:${.29+seed(i+16)*.19}">${code}</div>`}).join('')+'</div><div class="orbit"></div><div class="orbit o2"></div><div class="orbit o3"></div><div class="scan"></div>'+Array.from({length:13},(_,i)=>`<i class="ribbon" style="--y:${13+i*6}%;--t:${3+seed(i+35)*5}s;--delay:${-seed(i)*6}s"></i>`).join('');
article.innerHTML=`<div class="stage ${mode?'purple':''}"><div class="world"><div class="selectionTint"></div>${effects}</div><canvas></canvas><div class="welcome">Welcome</div><div class="brand">IkkiTosen</div><div class="modules"><div class="module left"><span class="name" data-name="ShowGN">Show<span class="suffix">GN</span></span><span class="sub">Protein Design</span></div><div class="module right"><span class="name" data-name="SomaTO">Soma<span class="suffix">TO</span></span><span class="sub">Molecular Dynamics</span></div></div></div>`;
container.appendChild(article);let stage=article.querySelector('.stage'),canvas=stage.querySelector('canvas'),ctx=canvas.getContext('2d');let scene={mode,stage,canvas,ctx,selection:0,selectionStart:0};scenes.push(scene);const resize=()=>{let r=stage.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(r.width*d));canvas.height=Math.max(1,Math.round(r.height*d));ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)};let o=new ResizeObserver(resize);o.observe(stage);observers.push(o);resize()}}
function glyphArt(ctx,mode,index,x,y,w,h,t,alpha){const grid=grids[index],cols=index?76:56,dx=w/cols,dy=h/grid.length,fs=Math.min(dx*1.3,dy*.94);ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`normal ${fs}px "Courier New",monospace`;let palette=index?[174,213,255]:mode?[207,175,255]:[169,239,199];grid.forEach((row,j)=>{for(let i=0;i<row.length;i++){let n=Number(row[i]);if(!n)continue;let shine=index===1?0:.18*Math.pow(.5+.5*Math.sin(t*.9-i*.16+j*.17),12),l=.17+.83*Math.pow(n/9,1.05),rgb=palette.map(v=>Math.min(255,Math.round(v*(l+shine))));ctx.fillStyle=`rgba(${rgb.join(',')},${alpha*.93})`;ctx.fillText(AA[Math.floor(rand(i+j*cols+index*7000)*20)],x+(i+.5)*dx,y+(j+.5)*dy)}});ctx.restore()}
const pdb='56,56,120;48,67,84;44,41,57;39,47,20;19,28,-6;28,31,-44;-3,22,-65;3,10,-100;-31,-3,-109;-47,-4,-144;-70,25,-133;-57,40,-101;-21,53,-100;-2,74,-74;11,73,-37;-5,76,-3;8,73,32;-6,63,66;6,64,102;7,30,119;23,14,149;39,-13,128;41,-29,94;14,-54,97;-11,-28,108;-2,-5,78;-5,-35,54;-40,-41,68;-52,-6,61;-35,-5,27;-51,-37,16;-86,-25,26;-80,8,8;-68,-10,-24;-97,-34,-22;-122,-5,-17;-108,11,-49;-110,-22,-68;-72,-27,-71;-61,-63,-71;-25,-69,-78;9,-83,-66;23,-67,-34;58,-60,-22;71,-45,11;105,-29,17;113,-23,53;143,-1,45;120,26,31;88,15,47;71,14,13;45,-10,1;37,-14,-36;7,-29,-54;8,-36,-91;-20,-48,-114'.split(';').map(s=>s.split(',').map(Number));

/* ShowGN: high-resolution helmet, with a single localized crescent light sweep. */
function morton(x,y){
 let a=clamp(Math.round(x*127),0,127),b=clamp(Math.round(y*127),0,127),n=0;
 for(let k=0;k<7;k++){n|=((a>>k)&1)<<(k*2);n|=((b>>k)&1)<<(k*2+1)}
 return n;
}
/* Interpolate the original helmet's luminance and silhouette at 82 x 58.
   The finer grid retains the same artwork and its letter identities across all folds. */
const helmetCols=82,helmetRows=58,helmetGlyphs=[];

/* Exact hand-marked crescent area of the original 56 x 40 source mask. */
const crescentRanges=[
 [[55,55]],[[54,55]],[[53,54]],[[51,53]],[[50,52]],[[48,51]],[[47,50]],[[45,49]],[[43,48]],
 [[41,47]],[[39,45]],[[36,43]],[[33,42]],[[30,40]],[[1,3],[26,38]],
 [[2,7],[18,35]],[[3,33]],[[5,30]],[[7,26]]
];
function helmetSample(i,j){
 const x=(i+.5)*56/helmetCols-.5,y=(j+.5)*40/helmetRows-.5,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
 let cov=0,sum=0,moon=0;
 for(let oy=0;oy<2;oy++)for(let ox=0;ox<2;ox++){
  const gx=ix+ox,gy=iy+oy,w=(ox?fx:1-fx)*(oy?fy:1-fy),v=Number(grids[0][gy]?.[gx])||0;
  if(v>0){
   cov+=w;sum+=v*w;
   if(crescentRanges[gy]?.some(([lo,hi])=>gx>=lo&&gx<=hi))moon+=w;
  }
 }
 return {cov,sum,moon};
}
for(let j=0;j<helmetRows;j++)for(let i=0;i<helmetCols;i++){
 const {cov,sum,moon}=helmetSample(i,j);
 if(cov<.46)continue;
 const intensity=clamp(sum/cov/9,0,1),lit=(.13+.86*Math.pow(intensity,1.12))*(.65+.35*cov);
 helmetGlyphs.push({x:149+(i+.5)*302/helmetCols,y:94+(j+.5)*252/helmetRows,
 lit,moon:moon>=cov*.62,aa:AA[Math.floor(rand(i+j*helmetCols)*20)],i,j,order:morton((i+.5)/helmetCols,(j+.5)/helmetRows)});
}
helmetGlyphs.sort((a,b)=>a.order-b.order||a.j-b.j||a.i-b.i);
const originalGlyphSize=Math.min(302/helmetCols*1.25,252/helmetRows*.94);
function residueRGB(light){
 const p=clamp(light,0,1),q=Math.pow(p,1.07);
 return [Math.round(57+174*q),Math.round(34+175*q),Math.round(91+164*q)];
}


/* Actual residue glyphs are shared by the cascading rain and helmet. Only this
   local ShowGN effect repeats; Welcome and IkkiTosen retain their one-shot timing. */
const helmetRainColumns=36,helmetRainHeight=680;
helmetGlyphs.forEach((g,k)=>{
 const col=(k*17)%helmetRainColumns,row=Math.floor(k/helmetRainColumns);
 g.rainX=15+col*570/(helmetRainColumns-1)+(seed(k*93+12)-.5)*2.5;
 g.rainY=row*helmetRainHeight/Math.ceil(helmetGlyphs.length/helmetRainColumns)+seed(col*29+4)*helmetRainHeight;
 g.rainSpeed=29+seed(col*81+21)*25;
 g.rainLit=.63+seed(k*19+6)*.31;
 g.rainAlpha=.48+seed(k*41+9)*.25;
 g.gatherDelay=seed(k*37+11)*.65;
 g.releaseDelay=seed(k*83+17)*.58;
});
function rainPoint(g,t){
 return {x:g.rainX,y:((g.rainY+t*g.rainSpeed)%helmetRainHeight+helmetRainHeight)%helmetRainHeight-30};
}
function smooth01(x){let q=clamp(x,0,1);return q*q*(3-2*q)}
function drawHelmet(ctx,mode,t,alpha,stage){
 const start=5.22,cycle=14,passed=Math.max(0,t-start);
 const phase=passed%cycle,cycleStart=t-phase;
 const gatherStart=2.0,gatherEnd=5.0,releaseStart=10.0,releaseEnd=13.0;
 const sweep=(phase-5.75)/2.35,moonOn=sweep>=0&&sweep<=1,front=126+350*clamp(sweep,0,1);
 const scaleForm=phase<gatherEnd?smooth01((phase-gatherStart)/(gatherEnd-gatherStart)):phase<releaseStart?1:1-smooth01((phase-releaseStart)/(releaseEnd-releaseStart));
 const rainEmphasis=Math.round((1-scaleForm)*alpha*40)/40;
 if(stage&&stage._rainEmphasis!==rainEmphasis){stage._rainEmphasis=rainEmphasis;stage.style.setProperty('--rain-emphasis',String(rainEmphasis))}
 if(alpha<=0)return;
 const particleSize=8.0+(originalGlyphSize-8.0)*scaleForm;
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.beginPath();ctx.rect(0,0,600,620);ctx.clip();
 ctx.font='normal '+particleSize+'px "Courier New",monospace';
 for(const g of helmetGlyphs){
  let x,y,formed=0;
  if(phase<gatherStart||phase>=releaseEnd){
   const r=rainPoint(g,t);x=r.x;y=r.y;
  }else if(phase<gatherEnd){
   const begin=gatherStart+g.gatherDelay;
   if(phase<begin){const r=rainPoint(g,t);x=r.x;y=r.y}
   else {
    const r=rainPoint(g,cycleStart+begin),u=(phase-begin)/(gatherEnd-begin),q=smooth01(u);
    const bend=Math.sin(Math.PI*u)*(8+16*seed(g.i*51+g.j*23))*(g.i%2?1:-1);
    x=r.x+(g.x-r.x)*q+bend*.75;y=r.y+(g.y-r.y)*q-bend*.45;
    formed=q;
   }
  }else if(phase<releaseStart){
   x=g.x;y=g.y;formed=1;
  }else {
   const begin=releaseStart+g.releaseDelay;
   if(phase<begin){x=g.x;y=g.y;formed=1}
   else{
    const r=rainPoint(g,cycleStart+releaseEnd),u=(phase-begin)/(releaseEnd-begin),q=smooth01(u);
    const bend=Math.sin(Math.PI*u)*(7+13*seed(g.i*67+g.j*31))*(g.j%2?1:-1);
    x=g.x+(r.x-g.x)*q+bend*.6;y=g.y+(r.y-g.y)*q+bend*.55;
    formed=1-q;
   }
  }
  const base=residueRGB(g.rainLit+(g.lit-g.rainLit)*formed);
  const envelope=moonOn&&g.moon?Math.exp(-.5*((g.x-front)/14.5)**2):0;
  const flash=envelope*.95*formed;
  const rgb=base.map((c,k)=>Math.round(c+([250,235,255][k]-c)*flash));
  const opacity=(g.rainAlpha+(.94-g.rainAlpha)*formed)*alpha;
  ctx.fillStyle='rgba('+rgb.join(',')+','+opacity+')';
  ctx.fillText(g.aa,x,y);
 }
 ctx.restore();
}

/* Film-road made exclusively of amino-acid glyphs and negative space.
   No solid film frames, drawn outlines, fill shapes or protein strokes. */
function film(ctx,t,alpha){
 const left=638,right=1162,fw=118;
 const proj=(x,z)=>[900+(x-900)*(.76+.24*z),320+z*92];
 const quad=(a,b,c,d)=>{ctx.beginPath();ctx.moveTo(...proj(a,c));ctx.lineTo(...proj(b,c));ctx.lineTo(...proj(b,d));ctx.lineTo(...proj(a,d));ctx.closePath()};
 const shift=t*35,step=Math.floor(shift/fw),off=-(shift%fw);
 ctx.save();quad(left,right,0,1);ctx.clip();ctx.textAlign='center';ctx.textBaseline='middle';
 let oldSize=0;
 function letter(x,z,id,lum,edge,size=0){
  const q=proj(x,z),fs=size||Math.round((4.65+.90*z)*10)/10;
  if(fs!==oldSize){ctx.font='normal '+fs+'px "Courier New",monospace';oldSize=fs}
  const val=clamp(lum,0,1),rgb=[Math.round(105+110*val),Math.round(154+81*val),Math.round(194+60*val)];
  ctx.fillStyle='rgba('+rgb.join(',')+','+(edge*alpha*(.31+.48*val))+')';
  ctx.fillText(AA[Math.floor(rand(id)*20)],q[0],q[1]);
 }
 for(let i=-1;i<7;i++){
  const x=left+off+i*fw,frameId=step+i,baseId=frameId*193;
  const edge=Math.min(1,Math.max(0,(x+fw-left)/90),Math.max(0,(right-x)/100));
  if(edge<=0)continue;
  // Two continuous rails; a row of negative spaces reads as film perforations.
  for(let k=0;k<19;k++){
   const px=x+3.5+k*6.1,highlight=.48+.25*seed(baseId+k*11);
   letter(px,.035,baseId+k,highlight,edge);
   letter(px,.965,baseId+29+k,highlight*.96,edge);
   letter(px,.175,baseId+57+k,.36+.18*seed(baseId+k*13+7),edge);
   letter(px,.825,baseId+89+k,.36+.18*seed(baseId+k*17+8),edge);
   if(k%3===0){
    letter(px,.103,baseId+117+k,.80,edge);letter(px,.897,baseId+143+k,.80,edge);
   }
  }
  // Thin residue-letter partitions between frames.
  for(let j=0;j<10;j++){
   const z=.205+j*.065;
   letter(x+2.5,z,baseId+161+j,.34+.18*seed(baseId+j*3),edge,4.6);
  }
  // Same fixed C-alpha view in every frame; one continuous typographic trace.
  ctx.save();quad(x+9,x+fw-9,.22,.78);ctx.clip();
  const trace=pdb.map(([u,v,z])=>[x+fw/2+(u*.86+z*.50)*.245,.50+(v*.80-z*.24+u*.12)*.00265]);
  let serial=0,carry=0;
  for(let k=0;k<trace.length-1;k++){
   const f=trace[k],g=trace[k+1],p0=proj(...f),p1=proj(...g),dist=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]);
   if(dist<=1e-6)continue;
   for(let offset=carry;offset<dist;offset+=3.6){
    const u=offset/dist,px=f[0]+(g[0]-f[0])*u,z=f[1]+(g[1]-f[1])*u;
    letter(px,z,9901+serial,.62+.25*seed(serial*37+19),edge,4.0);serial++;
   }
   carry=((carry-dist)%3.6+3.6)%3.6;
  }
  ctx.restore();oldSize=0;
 }
 ctx.restore();
}
function invasion(ctx,sel,p,t,rainEmphasis=0){
 if(!sel||p<=0)return;
 const front=sel===1?600+640*p:600-640*p,rgb=sel===1?'178,144,232':'108,190,242';
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
 if(sel===1){
  // Extend the ShowGN background across the former SomaTO half.
  // The original left-side CSS rain and helmet morph are not changed.
  ctx.beginPath();ctx.rect(600,0,600,620);ctx.clip();
  ctx.font='11px "Courier New",monospace';
  for(let i=0;i<36;i++){
   const x=610+i*16.6;
   const reached=clamp((front-x+45)/85,0,1);
   if(reached<=0)continue;
   const speed=28+seed(i*81+181)*27,offset=seed(i*29+104)*690;
   const edge=.76+.24*Math.sin(Math.PI*(x-600)/600);
   for(let j=0;j<34;j++){
    const y=(j*19.7+offset+t*speed)%670-25;
    const lit=(.16+.22*seed(i*67+j+280)+.17*rainEmphasis)*edge*reached;
    ctx.fillStyle='rgba(178,144,232,'+lit+')';
    ctx.fillText(AA[Math.floor(rand(i*97+j*19+5000)*20)],x,y);
   }
  }
  ctx.restore();ctx.save();
 }
 // The moving edge is retained; the chosen residue motion, not a generic
 // vertical rain field, persists after the edge reaches the opposite side.
 if(p<1){const g=ctx.createLinearGradient(front-65,0,front+65,0);g.addColorStop(0,'rgba('+rgb+',0)');g.addColorStop(.5,'rgba('+rgb+','+(.11*(1-p))+')');g.addColorStop(1,'rgba('+rgb+',0)');ctx.fillStyle=g;ctx.fillRect(front-65,70,130,470)}
 ctx.restore();
}

/* In-place gallop: retain the original residue-letter horse and articulate four legs. */
const horseWidth=421,horseHeight=187,horseDX=horseWidth/76,horseDY=horseHeight/23;
const horseOrigin={x:691,y:139};
// Restore the original unmodified galloping silhouette. All non-hair glyphs
// retain their original position, colour, size, and character for every frame.
const maneFringe={2:[44,50],3:[46,52],4:[40,52],5:[43,52],6:[44,52],7:[42,51],8:[43,50]};
const horseWindGlyphs=[];
grids[1].forEach((row,j)=>{for(let i=0;i<row.length;i++){
 const n=Number(row[i]);if(!n)continue;
 let part='fixed',weight=0,travel=0;
 // Root of the tail stays fixed where it joins the croup.
 if(j>=5&&j<=13&&i<22){
  weight=smooth01((22-i)/20);
  if(weight>0){part='tail';travel=(22-i)/22}
 }
 // Only the rear-facing fringe of the mane moves; ears, head, neck
 // and shoulders are deliberately excluded.
 const f=maneFringe[j];
 if(f&&i>=f[0]&&i<f[1]){
  weight=smooth01((f[1]-i)/(f[1]-f[0]))*(j===8?.55:1);
  if(weight>0){part='mane';travel=(f[1]-i)/(f[1]-f[0])}
 }
 const lit=.17+.83*Math.pow(n/9,1.05);
 horseWindGlyphs.push({x:(i+.5)*horseDX,y:(j+.5)*horseDY,aa:AA[Math.floor(rand(i+j*76+7000)*20)],rgb:[174,213,255].map(v=>Math.min(255,Math.round(v*lit))),part,weight,travel});
}});
function windHorsePoint(g,age){
 if(g.part==='fixed')return [g.x,g.y];
 const w=age*2*Math.PI/1.4,gust=.84+.16*Math.sin(age*2*Math.PI/5.2+.4),u=g.travel;
 const wave=w-3.6*u;
 if(g.part==='tail'){
  return [g.x+g.weight*gust*(-3.4+2.4*Math.sin(wave+.75)),g.y+g.weight*gust*(9.8*Math.sin(wave)+2.7*Math.sin(2*wave-.6))];
 }
 return [g.x+g.weight*gust*(-2.5+2.0*Math.sin(wave+.5)),g.y+g.weight*gust*(5.2*Math.sin(wave+.3)+1.2*Math.sin(2*wave))];
}
// Sparse AA wind particles, moving against the horse's facing direction.
// All paths stay in the SomaTO half; the horse silhouette softly occludes them.
const horseAirParticles=Array.from({length:25},(_,i)=>{
 const lane=i%5,base=[127,150,211,281,305][lane];
 return {aa:AA[Math.floor(rand(18210+i*31)*20)],phase:rand(19300+i*67),speed:165+115*rand(19410+i*73),
  y:base+(rand(19500+i*11)-.5)*14,size:9+4*rand(19600+i*23),opacity:.44+.32*rand(19700+i*17),sway:1+3*rand(19800+i*13),lane};
});
function drawHorseAir(ctx,age,alpha,spread=0){
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
 const front=600-640*spread,span=574;
 for(const p of horseAirParticles){
  const u=(p.phase+age*p.speed/span)%1;
  // Keep the established right-half stream exactly in place; during selection
  // continue each current from the right boundary into the former ShowGN half.
  for(let side=0;side<(spread>0?2:1);side++){
   const x=1191-span*u-side*span;
   const reveal=side?clamp((x-front+40)/100,0,1)*spread:1;
   if(reveal<=0)continue;
   const bend=p.lane<2?-22*Math.exp(-.5*Math.pow((x-1038)/91,2)):p.lane>=3?8*Math.exp(-.5*Math.pow((x-950)/115,2)):0;
   const y=p.y+bend+p.sway*Math.sin(u*8+age*.7+p.phase*6.28);
   // At the central seam the selected wind keeps flowing rather than fading out.
   const enter=side?hmixWind(smooth01(u/.09),1,spread):smooth01(u/.09);
   const leave=side?smooth01((1-u)/.12):hmixWind(smooth01((1-u)/.12),1,spread);
   const envelope=enter*leave;
   let clearance=25;
   const lx=x-horseOrigin.x,ly=y-horseOrigin.y;
   if(lx>-20&&lx<horseWidth+20&&ly>-20&&ly<horseHeight+20){
    for(const g of horseWindGlyphs){
     if(Math.abs(g.x-lx)>25||Math.abs(g.y-ly)>25)continue;
     const q=windHorsePoint(g,age);clearance=Math.min(clearance,Math.hypot(q[0]-lx,q[1]-ly));
    }
   }
   const visible=smooth01((clearance-6)/15),a=alpha*p.opacity*envelope*visible*reveal;
   if(a<.008)continue;
   ctx.font='normal '+p.size+'px "Courier New",monospace';
   ctx.shadowColor='rgba(103,199,255,'+(a*.55)+')';ctx.shadowBlur=3.2;
   ctx.fillStyle='rgba(171,229,255,'+a+')';ctx.fillText(p.aa,x,y);
  }
 }
 ctx.restore();
}
function hmixWind(a,b,u){return a+(b-a)*u}
function runningHorse(ctx,mode,t,alpha,spread=0){
 if(alpha<=0)return;
 const age=Math.max(0,t-5.22),fs=Math.min(horseDX*1.3,horseDY*.94);
 drawHorseAir(ctx,age,alpha,spread);
 // A feathered light front travels from the horse's head to its tail.
 // The light is applied exclusively to existing AA glyphs; no extra strokes or shapes.
 const period=2.85,progress=(age%period)/2.42;
 const front=horseWidth+48-(horseWidth+112)*progress;
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='normal '+fs+'px "Courier New",monospace';
 for(const g of horseWindGlyphs){
  const q=windHorsePoint(g,age),d=q[0]-front;
  const core=progress<=1?Math.exp(-.5*Math.pow(d/21,2)):0;
  const wake=progress<=1&&d>0?.24*Math.exp(-.5*Math.pow((d-22)/42,2)):0;
  const pulse=clamp(core*.84+wake,0,1);
  const detail=.38+.62*g.rgb[2]/255;
  const strength=pulse*detail*.88;
  const ice=[207,242,255],rgb=g.rgb.map((v,k)=>Math.round(v+(ice[k]-v)*strength));
  ctx.shadowColor='rgba(118,206,255,'+(pulse*.50)+')';ctx.shadowBlur=pulse>0.18?4.5*pulse:0;
  ctx.fillStyle='rgba('+rgb.join(',')+','+(alpha*.93)+')';
  ctx.fillText(g.aa,horseOrigin.x+q[0],horseOrigin.y+q[1]);
 }
 ctx.restore();
}
function draw(now){
 if(disposed)return;elapsed=reduced?16:initialElapsed+Math.max(0,(now-started)/1000);
 const fade=clamp((elapsed-5.22)/1,0,1),filmFade=clamp((elapsed-5.82)/.7,0,1);
 for(const scene of scenes){const {ctx,mode,selection}=scene;ctx.clearRect(0,0,W,H);
 let p=selection?(reduced?1:clamp((now-scene.selectionStart)/2100,0,1)):0;p=p*p*(3-2*p);if(selection&&scene.reverse)p=1-p;
 const showFade=selection===-1?1-p:1,somaFade=selection===1?1-p:1;
 if(fade>0){drawHelmet(ctx,mode,elapsed,fade*showFade,scene.stage);runningHorse(ctx,mode,elapsed,fade*somaFade,selection===-1?p:0)}
 if(filmFade>0&&somaFade>0)film(ctx,elapsed,filmFade*somaFade);
 invasion(ctx,selection,p,elapsed,scene.stage._rainEmphasis||0)}
 raf=requestAnimationFrame(draw)
}
build();raf=requestAnimationFrame(draw);
 function select(target,reverse=false){
  if(disposed)return;
  const sel=target==='showgun'?1:target==='somato'?-1:0;
  if(!sel)return;
  for(const scene of scenes){
   scene.selection=sel;scene.selectionStart=performance.now();scene.reverse=reverse;
   const stage=scene.stage;stage.classList.toggle('opening-reverse-initial',reverse);
   delete stage.dataset.selection;
   stage.querySelector('.selectionTint').getBoundingClientRect();
   stage.dataset.selection=sel===1?'show':'soma';
   if(reverse){
    stage.dataset.reverse=stage.dataset.selection;
    stage.getBoundingClientRect();
    requestAnimationFrame(()=>{if(disposed||!scene.reverse)return;stage.classList.remove('opening-reverse-initial');delete stage.dataset.selection;});
   }
  }
 }
 function reset(){for(const scene of scenes){scene.selection=0;scene.reverse=false;scene.stage.classList.remove('opening-reverse-initial');delete scene.stage.dataset.selection;delete scene.stage.dataset.reverse;}}
 return {get ready(){return !disposed&&elapsed>=5.9&&scenes.length===1},get elapsed(){return elapsed},select,reset,dispose(){disposed=true;cancelAnimationFrame(raf);observers.forEach(o=>o.disconnect());observers=[];scenes=[];container.replaceChildren();}};


}
