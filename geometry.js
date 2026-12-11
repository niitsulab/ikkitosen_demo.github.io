import {surface127} from './surface127.js';
import {poreMesh121} from './pore_mesh121.js';
import {V,catmull} from './math.js';
export function decode(buffer){
 const dv=new DataView(buffer),magic=new TextDecoder().decode(new Uint8Array(buffer,0,7));
 if(magic!=='EIDOS01')throw Error('Not an EIDOS structure packet');
 const n=dv.getUint32(8,true),bytes=dv.getUint32(12,true);if(n+16+bytes!==buffer.byteLength)throw Error('Truncated packet');
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,16,n))),arrays={};
 const types={f4:Float32Array,u4:Uint32Array,u2:Uint16Array,u1:Uint8Array};
 for(const [k,f] of Object.entries(meta.fields))arrays[k]=new types[f.dtype](buffer,16+n+f.offset,f.bytes/types[f.dtype].BYTES_PER_ELEMENT);
 return {meta,arrays,buffer};
}
export function selected(rs,text){
 const set=new Set();text=(text||'').trim();if(!text)return set;
 if(text==='all'){rs.forEach((r,i)=>set.add(i));return set}
 if(text.toLowerCase().startsWith('seq:')){
  const motif=text.slice(4).trim().toUpperCase(),cs={};rs.forEach((r,i)=>{if(r.protein)(cs[r.chain]??=[]).push(i)});
  for(const ids of Object.values(cs)){const s=ids.map(i=>rs[i].one).join('');for(let i=0;i<=s.length-motif.length;i++)if(s.slice(i,i+motif.length)===motif)ids.slice(i,i+motif.length).forEach(j=>set.add(j))}return set;
 }
 for(const g of text.split(';')){
  const split=g.indexOf(':');if(split<0)throw Error('Residue syntax: A:1-90,110-134;B:5-20');const chain=g.slice(0,split).trim();
  for(const p of g.slice(split+1).split(',')){
   const m=p.trim().match(/^(-?\d+)([A-Za-z]?)(?:-(-?\d+)([A-Za-z]?))?$/);if(!m)throw Error('Invalid residue range: '+p);
   const a=+m[1],b=m[3]===undefined?a:+m[3],ai=(m[2]||'').toUpperCase(),bi=(m[3]===undefined?m[2]:m[4]||'').toUpperCase();
   rs.forEach((r,i)=>{const ins=r.ins.toUpperCase();if((chain==='*'||chain===r.chain||chain==='_'&&!r.chain)&&(r.auth>a||r.auth===a&&ins>=ai)&&(r.auth<b||r.auth===b&&ins<=bi))set.add(i)});
  }
 }return set;
}
const PALETTE=['#48c9b0','#e9a445','#718fee','#e7659c','#89c84d','#b48ae8','#49b6e2','#d6c448','#e56c5c','#b89c78','#4d9d83','#8b9bad'];
export function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)}
function gradient(t){t=Math.max(0,Math.min(1,t));return [.25+.70*t,.72-.36*t,.87-.53*t]}
export function metricColor(value,mode,lo=0,hi=1){
 if(value===null||value===undefined||!Number.isFinite(value))return [.47,.51,.58];
 if(mode==='plddt'){if(value>=90)return rgb('#0053D6');if(value>=70)return rgb('#65CBF3');if(value>=50)return rgb('#FFDB13');return rgb('#FF7D45')}
 if(mode==='cluster')return rgb(PALETTE[Math.abs(Math.round(value))%PALETTE.length]);
 return gradient((value-lo)/(hi-lo||1));
}
export function buildMesh(packet,options={}){
 if(options.layers127){
  const layers=options.layers127,baseOptions={...options,layers127:null};
  const base=buildMesh(packet,baseOptions),meshes=[];
  if(options.baseVisible127!==false)meshes.push(base);
  else if(options.sidechains==='all')meshes.push(buildMesh(packet,{...baseOptions,center:base.center,representation:'sidechain132',pore121:null,skipPore121:true}));
  for(const layer of layers){if(!layer.enabled)continue;const foc=!!options.focus127&&/^(protein|backbone|sidechain)$/i.test(String(layer.selection||'').trim());meshes.push(buildMesh(packet,{...baseOptions,center:base.center,show:'all',hide:'',fade:'',highlight:foc?options.highlight:'',fadeOthers:foc&&!!options.fadeOthers,focusIsActive:foc&&!!options.focusIsActive,fadeOpacity:options.fadeOpacity,atomIndices127:layer.indices,representation:layer.representation,color:layer.colorMode==='identity'?'identity':'solid',index:options.index,solidColor:layer.color,sidechains:'none',skipPore121:true,pore121:null,opacity127:layer.opacity??1,surfaceSpacing127:layer.spacing||1.15}));}
  let bytes=0;for(const m of meshes)bytes+=m.opaque.byteLength+m.transparent.byteLength;
  if(bytes>64*1048576)throw Error('Display layers exceed 64 MiB for one model. Reduce layers or surface detail.');
  const join=key=>{const result=new Float32Array(meshes.reduce((n,m)=>n+m[key].length,0));let o=0;for(const m of meshes){result.set(m[key],o);o+=m[key].length;}return result;};
  return {...base,opaque:join('opaque'),transparent:join('transparent'),meta:{...base.meta,sidechainBonds132:meshes.reduce((n,m)=>n+(m.meta.sidechainBonds132||0),0),displayLayers127:layers.filter(l=>l.enabled).length,surface127:meshes.map(m=>m.meta.surface127).filter(Boolean)}};
 }

 const {meta,arrays:a}=packet,rs=meta.residue_table,n=rs.length;
 const highlight=selected(rs,options.highlight),faded=selected(rs,options.fade),hidden=selected(rs,options.hide),show=selected(rs,options.show||'all');
 const selectedAtoms127=options.atomIndices127?new Set(options.atomIndices127):null;
 const positions=[],byres=Array.from({length:n},()=>[]),atomMap=Array.from({length:n},()=>({}));
 const r=options.rotation,t=options.translation||[0,0,0];
 for(let i=0;i<meta.atoms;i++){
  let p=Array.from(a.xyz.subarray(i*3,i*3+3));if(r)p=[0,1,2].map(j=>p[0]*r[0][j]+p[1]*r[1][j]+p[2]*r[2][j]+t[j]);
  positions.push(p);if(!selectedAtoms127||selectedAtoms127.has(i)){byres[a.atom_res[i]].push(i);atomMap[a.atom_res[i]][meta.atom_names[a.atom_name[i]]]=i;}
 }
 const ca=rs.map((x,i)=>atomMap[i].CA===undefined?null:positions[atomMap[i].CA]);
 const present=ca.filter((p,i)=>p&&rs[i].protein);let center=present.length?present.reduce((v,p)=>V.add(v,p),[0,0,0]).map(x=>x/present.length):positions.reduce((v,p)=>V.add(v,p),[0,0,0]).map(x=>x/positions.length);
 if(options.center)center=options.center;
 for(let i=0;i<positions.length;i++)positions[i]=V.sub(positions[i],center);
 if(meta.box_corners){meta.render_box=meta.box_corners.map(p=>{let q=p;if(r)q=[0,1,2].map(j=>p[0]*r[0][j]+p[1]*r[1][j]+p[2]*r[2][j]+t[j]);return V.sub(q,center)});}
 const capos=ca.map(p=>p?V.sub(p,center):null);
 const color=i=>{
  if(highlight.has(i)&&options.preserveHighlightColor===false)return rgb(options.highlightColor||'#f6b35c');
  if(options.color==='solid')return rgb(options.solidColor||'#5ed6c5');
  if(options.color==='identity')return metricColor(options.index||0,'cluster');
  if(options.color==='plddt')return metricColor(a.res_plddt[i],'plddt');
  if(options.color==='rmsf_residue139')return metricColor(options.residueMetric139?.[i],'rmsf',options.low??0,options.high??1);
  if(options.color==='deviation')return metricColor(options.deviations?.[i],'rmsd',0,options.maxDeviation||8);
  return metricColor(options.value,options.color,options.low||0,options.high??1);
 };
 const hiddenChains121=new Set(options.hiddenChains121||[]);
 const alpha=i=>hiddenChains121.has(rs[i].chain)||hidden.has(i)||!show.has(i)?0:faded.has(i)||(options.fadeOthers&&(highlight.size||options.focusIsActive)&&!highlight.has(i))?(options.fadeOpacity??.15):1;
 let opaque=[],transparent=[],hbondCount=0;
 function vertex(out,p,n,c,alpha){out.push(...p,...n,...c,alpha)}
 function quad(p0,p1,p2,p3,n0,n1,n2,n3,c0,c1,a0,a1){
  const out=Math.min(a0,a1)<.99?transparent:opaque;if(a0===0&&a1===0)return;
  vertex(out,p0,n0,c0,a0);vertex(out,p1,n1,c0,a0);vertex(out,p2,n2,c1,a1);
  vertex(out,p0,n0,c0,a0);vertex(out,p2,n2,c1,a1);vertex(out,p3,n3,c1,a1);
 }
 // Smooth backbone ribbon. Helix/sheet width uses explicit heuristic SS metadata.
 let segments=[],segment=[];
 rs.forEach((res,i)=>{if(!res.protein||!capos[i]){if(segment.length>1)segments.push(segment);segment=[];return}
  const last=segment.at(-1);if(last!==undefined&&(rs[last].chain!==res.chain||V.norm(V.sub(capos[i],capos[last]))>4.8)){if(segment.length>1)segments.push(segment);segment=[]}segment.push(i)});
 if(segment.length>1)segments.push(segment);
 const ribbonSteps=options.fastPlayback?2:4,ribbonSides=options.fastPlayback?6:8;
 for(const ids of (['sticks','spheres','hbonds','surface','sidechain132'].includes(options.representation)?[]:segments)){
  let rings=[],lastWidth=null;
  for(let j=0;j<ids.length-1;j++)for(let step=0;step<ribbonSteps;step++){
   const f=step/ribbonSteps,i=ids[j],p=catmull(capos[ids[Math.max(j-1,0)]],capos[i],capos[ids[j+1]],capos[ids[Math.min(j+2,ids.length-1)]],f);
   const next=catmull(capos[ids[Math.max(j-1,0)]],capos[i],capos[ids[j+1]],capos[ids[Math.min(j+2,ids.length-1)]],Math.min(f+.025,1));
   const tangent=V.unit(V.sub(next,p));let width;
   const m=atomMap[i];if(m.O!==undefined&&m.C!==undefined)width=V.sub(positions[m.O],positions[m.C]);else width=Math.abs(tangent[0])<.85?[1,0,0]:[0,1,0];
   width=V.unit(V.sub(width,V.mul(tangent,V.dot(width,tangent))));if(lastWidth&&V.dot(width,lastWidth)<0)width=V.mul(width,-1);
   if(lastWidth)width=V.unit(V.add(V.mul(lastWidth,.6),V.mul(width,.4)));lastWidth=width;
   const normal=V.unit(V.cross(tangent,width)),ss=rs[i].ss;
   let w=ss==='H'?1.15:ss==='E'?1.5:.28,th=ss==='C'?.28:.20;
   if(ss==='E'&&rs[ids[j+1]].ss!=='E')w=2.0*(1-f)+.15;
   const ring=[];for(let k=0;k<ribbonSides;k++){const ang=k*2*Math.PI/ribbonSides,delta=V.add(V.mul(width,Math.cos(ang)*w),V.mul(normal,Math.sin(ang)*th));
    const norm=V.unit(V.add(V.mul(width,Math.cos(ang)/w),V.mul(normal,Math.sin(ang)/th)));ring.push([V.add(p,delta),norm])}
   rings.push({ring,i,alpha:alpha(i),color:color(i)});
  }
  for(let j=1;j<rings.length;j++){const a=rings[j-1],b=rings[j];if(!a.alpha||!b.alpha)continue;for(let k=0;k<ribbonSides;k++){const l=(k+1)%ribbonSides;quad(a.ring[k][0],a.ring[l][0],b.ring[l][0],b.ring[k][0],a.ring[k][1],a.ring[l][1],b.ring[l][1],b.ring[k][1],a.color,b.color,a.alpha,b.alpha)}}
 }
 function cylinder(p,q,c,al,radius=.14){const tangent=V.unit(V.sub(q,p));if(V.norm(V.sub(q,p))<.05)return;const u=V.unit(V.cross(tangent,Math.abs(tangent[0])<.85?[1,0,0]:[0,1,0])),v=V.cross(tangent,u),sides=options.fastPlayback?4:6;
  for(let k=0;k<sides;k++){const t=k*2*Math.PI/sides,s=(k+1)*2*Math.PI/sides,n0=V.add(V.mul(u,Math.cos(t)),V.mul(v,Math.sin(t))),n1=V.add(V.mul(u,Math.cos(s)),V.mul(v,Math.sin(s)));quad(V.add(p,V.mul(n0,radius)),V.add(p,V.mul(n1,radius)),V.add(q,V.mul(n1,radius)),V.add(q,V.mul(n0,radius)),n0,n1,n1,n0,c,c,al,al)}
 }
 function sphere(p,c,al,radius=.45){const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],faces=[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]],out=al<.99?transparent:opaque;for(const f of faces)for(const j of f)vertex(out,V.add(p,V.mul(dirs[j],radius)),dirs[j],c,al)}
 let sidechainBonds132=0;const cov={C:.76,N:.71,O:.66,S:1.05,P:1.07,F:.57,Cl:1.02,Br:1.2,I:1.39,H:.31};
 for(let i=0;i<n;i++){
  if(!alpha(i)||(options.representation==='surface'&&options.sidechains!=='all'))continue;
  const draw=['sticks','spheres'].includes(options.representation)||!rs[i].protein||options.sidechains==='all'||options.sidechains==='selected'&&highlight.has(i);if(!draw||(options.representation==='sidechain132'&&!rs[i].protein))continue;   // the sidechain-only mesh must not redraw lipid (it has its own layer)
  const ids=byres[i].filter(j=>meta.elements[a.element[j]]!=='H');
  if(options.representation==='spheres'||ids.length===1){for(const j of ids)sphere(positions[j],color(i),alpha(i),rs[i].protein ? .65 : .8);if(options.representation==='spheres')continue;}
  for(let x=0;x<ids.length;x++)for(let y=x+1;y<ids.length;y++){
   const j=ids[x],k=ids[y],jn=meta.atom_names[a.atom_name[j]],kn=meta.atom_names[a.atom_name[k]];
   if(options.representation!=='sticks'&&rs[i].protein&&['N','CA','C','O','OXT'].includes(jn)&&['N','CA','C','O','OXT'].includes(kn))continue;
   const e1=meta.elements[a.element[j]],e2=meta.elements[a.element[k]],cut=(cov[e1]||.8)+(cov[e2]||.8)+.42,d=V.norm(V.sub(positions[j],positions[k]));
   if(d<cut&&d>.4){cylinder(positions[j],positions[k],color(i),alpha(i),.19);if(rs[i].protein&&(!['N','CA','C','O','OXT'].includes(jn)||!['N','CA','C','O','OXT'].includes(kn)))sidechainBonds132++;}
  }
 }
 // Explicit-hydrogen geometric contacts only: D-A <= 3.5 A, H-A <= 2.5 A, D-H-A >= 150 degrees.
 if(options.representation==='hbonds'){
  const donors=[],acceptors=[],grid=new Map(),key=p=>p.map(x=>Math.floor(x/3.5)).join(',');
  for(let j=0;j<meta.atoms;j++){const e=meta.elements[a.element[j]];if(!['N','O','S'].includes(e)||!alpha(a.atom_res[j]))continue;acceptors.push(j);const k=key(positions[j]);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(j)}
  for(let h=0;h<meta.atoms;h++){if(meta.elements[a.element[h]]!=='H')continue;let donor=-1,near=1.35;for(const j of byres[a.atom_res[h]]){if(!['N','O','S'].includes(meta.elements[a.element[j]]))continue;const d=V.norm(V.sub(positions[j],positions[h]));if(d<near){near=d;donor=j}}if(donor>=0)donors.push([donor,h])}
  let count=0;for(const [d,h] of donors){const p=positions[d],q=positions[h],g=p.map(x=>Math.floor(x/3.5));for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)for(const aidx of grid.get([g[0]+x,g[1]+y,g[2]+z].join(','))||[]){if(aidx===d||a.atom_res[aidx]===a.atom_res[d])continue;const v=positions[aidx];if(V.norm(V.sub(p,v))>3.5||V.norm(V.sub(q,v))>2.5||V.dot(V.unit(V.sub(p,q)),V.unit(V.sub(v,q)))>-.866)continue;for(let seg=0;seg<5;seg++)cylinder(V.add(q,V.mul(V.sub(v,q),seg/5)),V.add(q,V.mul(V.sub(v,q),(seg+.55)/5)),[.5,.85,1],Math.min(alpha(a.atom_res[d]),alpha(a.atom_res[aidx])),.06);count++;hbondCount=count;if(count>20000)break}}
 }
 const pore121=options.pore121?poreMesh121(options.pore121,{rotation:r,translation:t,center},{opacity:options.poreOpacity121,colorRange:options.poreColorRange121}):null;
 if(pore121?.vertices.length)for(let k=0;k<pore121.vertices.length;k++)transparent.push(pore121.vertices[k]);
 let surfaceInfo127=null;
 if(options.representation==='surface'){
  const vdw={H:1.2,C:1.7,N:1.55,O:1.52,S:1.8,P:1.8,F:1.47,Cl:1.75,Br:1.85,I:1.98};
  const atoms=[];for(let i=0;i<positions.length;i++)if(alpha(a.atom_res[i])&&(!selectedAtoms127||selectedAtoms127.has(i))){const e=meta.elements[a.element[i]];if(e!=='H')atoms.push({p:positions[i],r:vdw[e]||1.7,color:color(a.atom_res[i]),alpha:alpha(a.atom_res[i])});}
  const sf=surface127(atoms,{spacing:options.surfaceSpacing127||1.15});surfaceInfo127={kind:'SAS',probe:sf.probe,spacing:sf.spacing,triangles:sf.triangles};
  const target=opaque;for(let i=0;i<sf.data.length;i++)target.push(sf.data[i]);
 }
 if(Number.isFinite(options.opacity127)&&options.opacity127<1){for(let i=9;i<opaque.length;i+=10)opaque[i]*=options.opacity127;for(let i=9;i<transparent.length;i+=10)transparent[i]*=options.opacity127;transparent=transparent.concat(opaque);opaque=[];}
 const pick=capos.map((p,i)=>p&&alpha(i)>0?{p,i}:null).filter(Boolean);
 const radius=positions.reduce((s,p)=>Math.max(s,V.norm(p)),2);
 return {opaque:new Float32Array(opaque),transparent:new Float32Array(transparent),pick,center,radius,meta:{id:meta.id,name:meta.name,atoms:meta.atoms,residues:meta.residues,box:meta.box||null,render_box:meta.render_box||null,hbondCount,sidechainBonds132,surface127:surfaceInfo127,renderTransform121:{rotation:r||null,translation:t,center},pore121:pore121?{count:pore121.count,minRadius:pore121.minRadius,maxRadius:pore121.maxRadius,sourceCount:pore121.sourceCount,decimated:pore121.decimated}:null,hbondWarning:options.representation==='hbonds'&&!meta.elements.includes('H')?'No explicit H atoms; no hydrogen-bond geometry can be evaluated.':null},ssHeuristic:true};
}
