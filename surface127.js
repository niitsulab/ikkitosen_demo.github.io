/* Solvent-accessible union-of-vdW-spheres isosurface, evaluated in a worker.
 * Not a solvent-excluded/Connolly surface. Voxel grid <= 450k points; mesh <=
 * 120k triangles. Adaptive grid spacing is returned explicitly. No N^2 matrix.
 */
export function surface127(atoms,{probe=1.4,spacing=1.15,maxGrid=450000,maxTriangles=120000}={}){
 if(!atoms.length)return {data:new Float32Array(),spacing,triangles:0};
 if(atoms.length>60000)throw Error('Surface limit: 60,000 atoms per layer. Narrow the selection.');
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const a of atoms)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],a.p[j]-a.r-probe-2);hi[j]=Math.max(hi[j],a.p[j]+a.r+probe+2);}
 let step=spacing,dims;
 for(let guard=0;guard<30;guard++){dims=lo.map((v,j)=>Math.ceil((hi[j]-v)/step)+1);if(dims.reduce((n,v)=>n*v,1)<=maxGrid)break;step*=1.15;}
 const [nx,ny,nz]=dims,N=nx*ny*nz;if(N>maxGrid)throw Error('Surface grid exceeds budget');
 const field=new Float32Array(N);field.fill(step*4);const own=new Int32Array(N);own.fill(-1);const idx=(x,y,z)=>(z*ny+y)*nx+x;
 for(let i=0;i<atoms.length;i++){const a=atoms[i],rr=a.r+probe,b=rr+2*step;
  const a0=lo.map((v,j)=>Math.max(0,Math.floor((a.p[j]-b-v)/step))),a1=lo.map((v,j)=>Math.min(dims[j]-1,Math.ceil((a.p[j]+b-v)/step)));
  for(let z=a0[2];z<=a1[2];z++)for(let y=a0[1];y<=a1[1];y++)for(let x=a0[0];x<=a1[0];x++){
   const k=idx(x,y,z),d=Math.hypot(lo[0]+x*step-a.p[0],lo[1]+y*step-a.p[1],lo[2]+z*step-a.p[2])-rr;
   if(d<field[k]){field[k]=d;own[k]=i;}
  }
 }
 const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],tets=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]],edges=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
 const out=[];let tris=0;
 function triangle(a,b,c){
  if(++tris>maxTriangles)throw Error('Surface triangle budget exceeded. Increase surface grid spacing or narrow the selection.');
  for(const v of [a,b,c]){const atom=atoms[v.owner]||atoms[0],n=v.p.map((p,j)=>p-atom.p[j]),nn=Math.hypot(...n)||1;out.push(...v.p,...n.map(v=>v/nn),...atom.color,atom.alpha);}
 }
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  const ks=corners.map(c=>idx(x+c[0],y+c[1],z+c[2])),vs=ks.map(k=>field[k]);if(vs.every(v=>v>=0)||vs.every(v=>v<0))continue;
  const ps=corners.map(c=>[lo[0]+(x+c[0])*step,lo[1]+(y+c[1])*step,lo[2]+(z+c[2])*step]);
  for(const tet of tets){const points=[];for(const [e0,e1]of edges){const a=tet[e0],b=tet[e1];if((vs[a]<0)===(vs[b]<0))continue;const t=vs[a]/(vs[a]-vs[b]);points.push({p:ps[a].map((v,j)=>v+(ps[b][j]-v)*t),owner:own[ks[vs[a]<0?a:b]]});}
   if(points.length===3)triangle(...points);
   else if(points.length===4){
    // Four intersections form a convex quad. Sort about its plane before triangulation.
    const c=[0,1,2].map(j=>points.reduce((s,p)=>s+p.p[j],0)/4),u=points[0].p.map((v,j)=>v-c[j]),v=points[1].p.map((v,j)=>v-c[j]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],n=cross(u,v),w=cross(n,u),dot=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0),un=Math.hypot(...u)||1,wn=Math.hypot(...w)||1;
    points.sort((a,b)=>Math.atan2(dot(a.p.map((v,j)=>v-c[j]),w)/wn,dot(a.p.map((v,j)=>v-c[j]),u)/un)-Math.atan2(dot(b.p.map((v,j)=>v-c[j]),w)/wn,dot(b.p.map((v,j)=>v-c[j]),u)/un));triangle(points[0],points[1],points[2]);triangle(points[0],points[2],points[3]);
   }
  }
 }
 return {data:new Float32Array(out),spacing:step,triangles:tris,grid:dims,probe};
}
