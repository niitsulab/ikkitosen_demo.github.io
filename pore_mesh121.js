// Radius-accurate 3D lumen mesh. Input coordinates and radii are in Angstrom.
// No screen-space radius clamp; no substitution of another design's profile.
import {V} from './math.js';
export function poreMesh121(profile, transform={}, options={}){
 const points=(profile||[]).filter(p=>Array.isArray(p.center_A)&&p.center_A.length===3&&p.center_A.every(Number.isFinite)&&Number.isFinite(p.radius_A)&&p.radius_A>=0);
 if(points.length<2)return {vertices:new Float32Array(),count:0,reason:'No 3D centerline coordinates'};
 const R=transform.rotation,t=transform.translation||[0,0,0],center=transform.center||[0,0,0];
 const move=p=>V.sub(R?[0,1,2].map(j=>p[0]*R[0][j]+p[1]*R[1][j]+p[2]*R[2][j]+t[j]):p,center);
 const min=points.reduce((a,b)=>a.radius_A<b.radius_A?a:b),max=points.reduce((a,b)=>a.radius_A>b.radius_A?a:b);
 // Retain the measured minimum when a huge profile needs rendering decimation.
 const stride=Math.max(1,Math.ceil(points.length/1200));
 const sampled=points.filter((p,i)=>i%stride===0||i===points.length-1||p===min);
 const ps=sampled.map(p=>move(p.center_A)),nr=20,rings=[],out=[];let prev=null;
 const alpha=Number.isFinite(options.opacity)?Math.max(.05,Math.min(1,options.opacity)):.46;
 const range=Array.isArray(options.colorRange)&&options.colorRange.length===2&&options.colorRange.every(Number.isFinite)?options.colorRange:[min.radius_A,max.radius_A];
 const rgb=r=>{const x=Math.max(0,Math.min(1,(r-range[0])/(range[1]-range[0]||1)));return [1-x*.76,.48+x*.40,.22+x*.73]};
 for(let i=0;i<ps.length;i++){
  let tangent=V.unit(V.sub(ps[Math.min(i+1,ps.length-1)],ps[Math.max(0,i-1)]));if(V.norm(tangent)<1e-7)tangent=[0,0,1];
  let u=prev?V.sub(prev,V.mul(tangent,V.dot(prev,tangent))):[0,0,0];
  if(V.norm(u)<1e-6)u=V.cross(tangent,Math.abs(tangent[0])<.8?[1,0,0]:[0,1,0]);
  u=V.unit(u);const v=V.unit(V.cross(tangent,u));prev=u;
  const ring=[];for(let j=0;j<nr;j++){const a=2*Math.PI*j/nr,n=V.add(V.mul(u,Math.cos(a)),V.mul(v,Math.sin(a)));ring.push({p:V.add(ps[i],V.mul(n,sampled[i].radius_A)),n,c:rgb(sampled[i].radius_A)})}rings.push(ring);
 }
 const vertex=(v,a=alpha)=>out.push(...v.p,...v.n,...v.c,a);
 for(let i=1;i<rings.length;i++)for(let j=0;j<nr;j++){
  const k=(j+1)%nr,a=rings[i-1][j],b=rings[i-1][k],c=rings[i][k],d=rings[i][j];
  [a,b,c,a,c,d].forEach(v=>vertex(v));
 }
 // Sparse luminous cross-section bands, with thickness independent of radius.
 // Each band's circumference is at its measured radius, never a decorative halo.
 const bandStep=Math.max(1,Math.floor(rings.length/14));
 for(let i=0;i<rings.length;i++)if(i%bandStep===0||sampled[i]===min){
  const ri=rings[i];for(let j=0;j<nr;j++){const k=(j+1)%nr;const a=ri[j],b=ri[k];
   const inner=v=>({...v,p:V.sub(v.p,V.mul(v.n,Math.min(.035,sampled[i].radius_A)))});[a,b,inner(b),a,inner(b),inner(a)].forEach(v=>vertex(v,.92));
  }
 }
 return {vertices:new Float32Array(out),count:sampled.length,minRadius:min.radius_A,maxRadius:max.radius_A,minCenter:move(min.center_A),minAxis:min.axis_A,sourceCount:points.length,decimated:stride>1};
}
