import {selected} from './geometry.js';
export function packetCA(p){const out=new Map();for(let i=0;i<p.meta.atoms;i++){if(p.meta.atom_names[p.arrays.atom_name[i]]!=='CA')continue;const ri=p.arrays.atom_res[i],r=p.meta.residue_table[ri];if(r.protein)out.set(`${r.chain}:${r.auth}${r.ins}`,{index:ri,p:Array.from(p.arrays.xyz.subarray(i*3,i*3+3))});}return out;}
// Horn's least-squares rigid fit. Jacobi diagonalization avoids the negative-eigenvalue power-iteration trap.
export function fitPackets(mob,ref,range='all'){
 const a=packetCA(mob),b=packetCA(ref),sel=selected(ref.meta.residue_table,range),x=[],y=[];
 for(const [key,r] of b){if(sel.has(r.index)&&a.has(key)){x.push(a.get(key).p);y.push(r.p)}}if(x.length<3)throw Error('At least 3 matching CA atoms are needed for alignment.');
 const mean=arr=>[0,1,2].map(j=>arr.reduce((s,p)=>s+p[j],0)/arr.length),cx=mean(x),cy=mean(y),h=Array.from({length:3},()=>[0,0,0]);for(let k=0;k<x.length;k++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)h[i][j]+=(x[k][i]-cx[i])*(y[k][j]-cy[j]);
 const [[xx,xy,xz],[yx,yy,yz],[zx,zy,zz]]=h,N=[[xx+yy+zz,yz-zy,zx-xz,xy-yx],[yz-zy,xx-yy-zz,xy+yx,zx+xz],[zx-xz,xy+yx,-xx+yy-zz,yz+zy],[xy-yx,zx+xz,yz+zy,-xx-yy+zz]],Q=Array.from({length:4},(_,i)=>Array.from({length:4},(_,j)=>+(i===j)));
 for(let iter=0;iter<80;iter++){let p=0,q=1;for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(Math.abs(N[i][j])>Math.abs(N[p][q])){p=i;q=j}if(Math.abs(N[p][q])<1e-10)break;const phi=.5*Math.atan2(2*N[p][q],N[q][q]-N[p][p]),c=Math.cos(phi),s=Math.sin(phi);for(let k=0;k<4;k++){const u=N[k][p],v=N[k][q];N[k][p]=c*u-s*v;N[k][q]=s*u+c*v}for(let k=0;k<4;k++){const u=N[p][k],v=N[q][k];N[p][k]=c*u-s*v;N[q][k]=s*u+c*v;const a=Q[k][p],b=Q[k][q];Q[k][p]=c*a-s*b;Q[k][q]=s*a+c*b;}}
 let best=0;for(let i=1;i<4;i++)if(N[i][i]>N[best][best])best=i;const [w,u,v,z]=Q.map(row=>row[best]);const col=[[1-2*(v*v+z*z),2*(u*v-w*z),2*(u*z+w*v)],[2*(u*v+w*z),1-2*(u*u+z*z),2*(v*z-w*u)],[2*(u*z-w*v),2*(v*z+w*u),1-2*(u*u+v*v)]],rotation=col[0].map((_,i)=>col.map(row=>row[i])),translation=cy.map((v,j)=>v-cx.reduce((s,x,i)=>s+x*rotation[i][j],0));
 return {rotation,translation,center:cy,matched:x.length};
}
