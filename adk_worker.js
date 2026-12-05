/* ShowGN Web analysis worker (classic worker, no dependencies). All maths runs here so that the UI stays responsive.
   Ops: logo, consensus, pca, kabsch, structpca, stats, cif.  Every request carries id/rev; the caller drops stale replies. */
'use strict';
const AA='ACDEFGHIKLMNPQRSTVWY',LOG20=Math.log2(20);
/* ---------- sequence statistics (unique sequences are chosen by the caller) ---------- */
function counts(seqs,L,rows,s0,s1){const n=s1-s0+1,c=new Float64Array(n*20),gap=new Uint32Array(n);for(const r of rows){const o=r*L;for(let p=0;p<n;p++){const a=seqs[o+s0-1+p];if(a<20)c[p*20+a]++;else gap[p]++}}return {c,gap,n}}
function opLogo(m){const {seqs,L,rows,start,end,smallSample}=m,{c,gap,n}=counts(seqs,L,rows,start,end),f=new Float32Array(n*20),ic=new Float32Array(n),H=new Float32Array(n),tot=new Uint32Array(n);
  for(let p=0;p<n;p++){let t=0;for(let a=0;a<20;a++)t+=c[p*20+a];tot[p]=t;let h=0;for(let a=0;a<20;a++){const x=t?c[p*20+a]/t:0;f[p*20+a]=x;if(x>0)h-=x*Math.log2(x)}H[p]=h;const en=smallSample&&t?19/(2*Math.LN2*t):0;ic[p]=t?Math.max(0,LOG20-(h+en)):0}
  return {n:rows.length,start,end,freq:f,ic,entropy:H,gaps:gap,counted:tot,def:'IC = log2(20) - H(freq); uniform background; gaps excluded; '+(smallSample?'Miller-Madow-type small-sample correction ON':'no small-sample correction')}}
function opConsensus(m){const {seqs,L,rowsA,rowsB,start,end}=m,A=counts(seqs,L,rowsA,start,end),B=counts(seqs,L,rowsB,start,end),n=A.n,out={n,start,end,nA:rowsA.length,nB:rowsB.length,fA:new Float32Array(n*20),fB:new Float32Array(n*20),delta:new Float32Array(n*20),tvd:new Float32Array(n),consA:[],consB:[],differs:new Uint8Array(n)};
  const arg=(c,p)=>{let b=-1,bi=-1;for(let a=0;a<20;a++){if(c[p*20+a]>b){b=c[p*20+a];bi=a}}return b>0?AA[bi]:'-'};
  for(let p=0;p<n;p++){let ta=0,tb=0;for(let a=0;a<20;a++){ta+=A.c[p*20+a];tb+=B.c[p*20+a]}let tv=0;for(let a=0;a<20;a++){const x=ta?A.c[p*20+a]/ta:0,y=tb?B.c[p*20+a]/tb:0;out.fA[p*20+a]=x;out.fB[p*20+a]=y;out.delta[p*20+a]=x-y;tv+=Math.abs(x-y)}out.tvd[p]=tv/2;const ca=arg(A.c,p),cb=arg(B.c,p);out.consA.push(ca);out.consB.push(cb);out.differs[p]=ca!==cb?1:0}
  out.def='delta = fA - fB per amino acid; tvd = 0.5*sum|delta|; consensus = most frequent residue (ties: alphabetical); unique sequences only';return out}
/* ---------- small symmetric eigen solver (Jacobi) + subspace iteration ---------- */
function jacobi(M,n){const A=Float64Array.from(M),V=new Float64Array(n*n);for(let i=0;i<n;i++)V[i*n+i]=1;
  for(let sweep=0;sweep<100;sweep++){let off=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)off+=A[i*n+j]**2;if(off<1e-22)break;
    for(let p=0;p<n;p++)for(let q=p+1;q<n;q++){const apq=A[p*n+q];if(Math.abs(apq)<1e-300)continue;const th=(A[q*n+q]-A[p*n+p])/(2*apq),t=Math.sign(th||1)/(Math.abs(th)+Math.sqrt(th*th+1)),c=1/Math.sqrt(t*t+1),s=t*c;
      for(let k=0;k<n;k++){const akp=A[k*n+p],akq=A[k*n+q];A[k*n+p]=c*akp-s*akq;A[k*n+q]=s*akp+c*akq}
      for(let k=0;k<n;k++){const apk=A[p*n+k],aqk=A[q*n+k];A[p*n+k]=c*apk-s*aqk;A[q*n+k]=s*apk+c*aqk}
      for(let k=0;k<n;k++){const vkp=V[k*n+p],vkq=V[k*n+q];V[k*n+p]=c*vkp-s*vkq;V[k*n+q]=s*vkp+c*vkq}}}
  const idx=[...Array(n).keys()].sort((a,b)=>A[b*n+b]-A[a*n+a]);return {vals:idx.map(i=>A[i*n+i]),vecs:idx.map(i=>Float64Array.from({length:n},(_,k)=>V[k*n+i]))}}
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/2**32-.5}}
function topEig(M,m,k,iters=300){const b=Math.min(m,k+12),r=rng(12345);let Q=Array.from({length:b},()=>Float64Array.from({length:m},r));
  const mgs=Z=>{for(let i=0;i<Z.length;i++){for(let j=0;j<i;j++){let d=0;for(let t=0;t<m;t++)d+=Z[i][t]*Z[j][t];for(let t=0;t<m;t++)Z[i][t]-=d*Z[j][t]}let nn=0;for(let t=0;t<m;t++)nn+=Z[i][t]**2;nn=Math.sqrt(nn)||1;for(let t=0;t<m;t++)Z[i][t]/=nn}return Z};
  const mul=v=>{const o=new Float64Array(m);for(let i=0;i<m;i++){let s=0;const row=i*m;for(let j=0;j<m;j++)s+=M[row+j]*v[j];o[i]=s}return o};
  Q=mgs(Q);let prev=null;for(let it=0;it<iters;it++){Q=mgs(Q.map(mul));if(it%10===9){const T=Float64Array.from({length:b*b},(_,x)=>{const i=(x/b)|0,j=x%b;const mq=mul(Q[j]);let d=0;for(let t=0;t<m;t++)d+=Q[i][t]*mq[t];return d}),e=jacobi(T,b).vals.slice(0,k);if(prev&&e.every((v,i)=>Math.abs(v-prev[i])<=1e-12*Math.abs(v)+1e-300))break;prev=e}}
  const T=Float64Array.from({length:b*b},(_,x)=>{const i=(x/b)|0,j=x%b;const mq=mul(Q[j]);let d=0;for(let t=0;t<m;t++)d+=Q[i][t]*mq[t];return d}),e=jacobi(T,b),vecs=[];
  for(let c=0;c<k;c++){const y=new Float64Array(m);for(let i=0;i<b;i++){const w=e.vecs[c][i];for(let t=0;t<m;t++)y[t]+=w*Q[i][t]}vecs.push(y)}return {vals:e.vals.slice(0,k),vecs}}
function pcaOf(X,n,d,k){ // X: n x d row-major (already selected rows); columns are centred here
  const mu=new Float64Array(d);for(let i=0;i<n;i++)for(let j=0;j<d;j++)mu[j]+=X[i*d+j];for(let j=0;j<d;j++)mu[j]/=n;const Xc=new Float64Array(n*d);for(let i=0;i<n;i++)for(let j=0;j<d;j++)Xc[i*d+j]=X[i*d+j]-mu[j];
  k=Math.min(k,n-1,d);let trace=0;for(let i=0;i<n*d;i++)trace+=Xc[i]**2;if(n<2||trace===0)return {scores:new Float32Array(n*k),evr:new Float32Array(k),k,n,d,total_variance:0};
  let scores,vals;
  if(n<=d){const G=new Float64Array(n*n);for(let i=0;i<n;i++)for(let j=i;j<n;j++){let s=0;const a=i*d,b=j*d;for(let t=0;t<d;t++)s+=Xc[a+t]*Xc[b+t];G[i*n+j]=G[j*n+i]=s}const e=topEig(G,n,k);vals=e.vals;scores=new Float32Array(n*k);for(let c=0;c<k;c++){const sc=Math.sqrt(Math.max(vals[c],0));for(let i=0;i<n;i++)scores[i*k+c]=e.vecs[c][i]*sc}}
  else{const C=new Float64Array(d*d);for(let i=0;i<n;i++){const o=i*d;for(let a=0;a<d;a++){const xa=Xc[o+a];if(xa===0)continue;for(let b2=a;b2<d;b2++)C[a*d+b2]+=xa*Xc[o+b2]}}for(let a=0;a<d;a++)for(let b2=a+1;b2<d;b2++)C[b2*d+a]=C[a*d+b2];const e=topEig(C,d,k);vals=e.vals;scores=new Float32Array(n*k);for(let c=0;c<k;c++)for(let i=0;i<n;i++){let s=0;for(let t=0;t<d;t++)s+=Xc[i*d+t]*e.vecs[c][t];scores[i*k+c]=s}}
  return {scores,evr:Float32Array.from(vals.map(v=>v/trace)),k,n,d,total_variance:trace/(n-1)}}
function opPca(m){const {emb,d,rows,k}=m,n=rows.length,X=new Float64Array(n*d);rows.forEach((r,i)=>{for(let j=0;j<d;j++)X[i*d+j]=emb[r*d+j]});const o=pcaOf(X,n,d,k||3);o.rows=rows;o.def='PCA of ESM2 (650M) mean-pooled embeddings of the selected unique sequences; columns centred, no scaling; EVR = eigenvalue / total variance';return o}
/* ---------- rigid superposition (Horn 1987 quaternion method: a proper rotation, never a reflection) ---------- */
function horn(P,Q,idx){const n=idx.length;let cp=[0,0,0],cq=[0,0,0];for(const i of idx)for(let t=0;t<3;t++){cp[t]+=P[3*i+t];cq[t]+=Q[3*i+t]}for(let t=0;t<3;t++){cp[t]/=n;cq[t]/=n}
  const S=new Float64Array(9);for(const i of idx){const p=[P[3*i]-cp[0],P[3*i+1]-cp[1],P[3*i+2]-cp[2]],q=[Q[3*i]-cq[0],Q[3*i+1]-cq[1],Q[3*i+2]-cq[2]];for(let a=0;a<3;a++)for(let b=0;b<3;b++)S[3*a+b]+=p[a]*q[b]}
  const [Sxx,Sxy,Sxz,Syx,Syy,Syz,Szx,Szy,Szz]=S,N=[Sxx+Syy+Szz,Syz-Szy,Szx-Sxz,Sxy-Syx, Syz-Szy,Sxx-Syy-Szz,Sxy+Syx,Szx+Sxz, Szx-Sxz,Sxy+Syx,-Sxx+Syy-Szz,Syz+Szy, Sxy-Syx,Szx+Sxz,Syz+Szy,-Sxx-Syy+Szz],e=jacobi(N,4),q=e.vecs[0],[w,x,y,z]=q;
  const R=[w*w+x*x-y*y-z*z,2*(x*y-w*z),2*(x*z+w*y), 2*(x*y+w*z),w*w-x*x+y*y-z*z,2*(y*z-w*x), 2*(x*z-w*y),2*(y*z+w*x),w*w-x*x-y*y+z*z];return {R,cp,cq}}
function apply(T,X){const n=X.length/3,o=new Float64Array(X.length),{R,cp,cq}=T;for(let i=0;i<n;i++){const a=X[3*i]-cp[0],b=X[3*i+1]-cp[1],c=X[3*i+2]-cp[2];o[3*i]=R[0]*a+R[1]*b+R[2]*c+cq[0];o[3*i+1]=R[3]*a+R[4]*b+R[5]*c+cq[1];o[3*i+2]=R[6]*a+R[7]*b+R[8]*c+cq[2]}return o}
const rms=(A,B,idx)=>{let s=0;for(const i of idx)for(let t=0;t<3;t++)s+=(A[3*i+t]-B[3*i+t])**2;return Math.sqrt(s/idx.length)};
function opKabsch(m){const {ref,mob,fit,sets}=m,T=horn(mob,ref,fit),Y=apply(T,mob),out={fit_n:fit.length,fit_rmsd:rms(Y,ref,fit),sets:{},R:T.R,det:T.R[0]*(T.R[4]*T.R[8]-T.R[5]*T.R[7])-T.R[1]*(T.R[3]*T.R[8]-T.R[5]*T.R[6])+T.R[2]*(T.R[3]*T.R[7]-T.R[4]*T.R[6])};for(const [k,idx] of Object.entries(sets))out.sets[k]=idx.length?rms(Y,ref,idx):null;out.aligned=Y;return out}
function opStructPca(m){const {ref,coords,n,L,fit,k}=m,d=L*3,X=new Float64Array(n*d);for(let i=0;i<n;i++){const mob=Float64Array.from(coords.subarray(i*d,(i+1)*d));const Y=apply(horn(mob,ref,fit),mob);X.set(Y,i*d)}const o=pcaOf(X,n,d,k||3);o.def='CA coordinates superposed on the reference (fit residues given), flattened (3 x residues), centred, PCA; EVR = eigenvalue / total variance';return o}
/* ---------- statistics ---------- */
function ranks(a){const idx=[...a.keys()].sort((i,j)=>a[i]-a[j]),r=new Float64Array(a.length);for(let i=0;i<idx.length;){let j=i;while(j+1<idx.length&&a[idx[j+1]]===a[idx[i]])j++;const v=(i+j)/2+1;for(let t=i;t<=j;t++)r[idx[t]]=v;i=j+1}return r}
function pearson(x,y){const n=x.length;if(n<2)return NaN;let mx=0,my=0;for(let i=0;i<n;i++){mx+=x[i];my+=y[i]}mx/=n;my/=n;let sxy=0,sxx=0,syy=0;for(let i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sxx+=(x[i]-mx)**2;syy+=(y[i]-my)**2}return sxx&&syy?sxy/Math.sqrt(sxx*syy):NaN}
function desc(a){const v=Float64Array.from(a).sort(),n=v.length;if(!n)return {n:0};const mean=v.reduce((s,x)=>s+x,0)/n,sd=n>1?Math.sqrt(v.reduce((s,x)=>s+(x-mean)**2,0)/(n-1)):NaN,med=n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2;return {n,mean,median:med,sd,min:v[0],max:v[n-1]}}
function opStats(m){const {x,y,bins}=m,keep=[];for(let i=0;i<x.length;i++)if(Number.isFinite(x[i])&&(!y||Number.isFinite(y[i])))keep.push(i);const xs=keep.map(i=>x[i]),out={n_total:x.length,n_used:keep.length,n_excluded_missing:x.length-keep.length,x:desc(xs)};
  if(y){const ys=keep.map(i=>y[i]);out.y=desc(ys);out.pearson=pearson(xs,ys);out.spearman=pearson(ranks(xs),ranks(ys))}
  const B=bins||20,lo=out.x.min,hi=out.x.max,w=(hi-lo)/B||1,h=new Uint32Array(B);for(const v of xs)h[Math.min(B-1,Math.floor((v-lo)/w))]++;out.hist={lo,hi,counts:h};return out}
/* ---------- mmCIF (gemmi/PDB style) atom_site reader ---------- */
function opCif(m){const t=m.text,i0=t.indexOf('_atom_site.group_PDB');if(i0<0)throw new Error('no atom_site loop');const lines=t.slice(t.lastIndexOf('loop_',i0)).split('\n'),cols=[];let k=1;while(lines[k].startsWith('_'))cols.push(lines[k++].trim());
  const ix=n=>cols.indexOf('_atom_site.'+n),g=ix('group_PDB'),an=ix('label_atom_id'),rn=ix('label_comp_id'),ch=ix('label_asym_id'),rs=ix('label_seq_id'),x=ix('Cartn_x'),y=ix('Cartn_y'),z=ix('Cartn_z'),oc=ix('occupancy'),bf=ix('B_iso_or_equiv'),el=ix('type_symbol'),ca=ix('auth_asym_id'),ar=ix('auth_seq_id');
  const atoms=[];for(;k<lines.length;k++){const l=lines[k];if(!l||l.startsWith('#')||l.startsWith('loop_')||l.startsWith('_'))break;const f=l.trim().split(/\s+/);if(f[g]!=='ATOM')continue;atoms.push({a:f[an].replace(/"/g,''),r:f[rn],c:f[ca>=0?ca:ch],s:+f[rs],x:+f[x],y:+f[y],z:+f[z],o:+f[oc],b:+f[bf],e:f[el]})}
  const L=atoms.length?Math.max(...atoms.map(a=>a.s)):0,CA=new Float64Array(L*3).fill(NaN),BB=new Float64Array(L*12).fill(NaN),seq=Array(L).fill('-'),three={ALA:'A',CYS:'C',ASP:'D',GLU:'E',PHE:'F',GLY:'G',HIS:'H',ILE:'I',LYS:'K',LEU:'L',MET:'M',ASN:'N',PRO:'P',GLN:'Q',ARG:'R',SER:'S',THR:'T',VAL:'V',TRP:'W',TYR:'Y'},bbn={N:0,CA:1,C:2,O:3};
  for(const a of atoms){const i=a.s-1;seq[i]=three[a.r]||'X';if(a.a in bbn){const q=bbn[a.a];BB[i*12+q*3]=a.x;BB[i*12+q*3+1]=a.y;BB[i*12+q*3+2]=a.z;if(a.a==='CA'){CA[i*3]=a.x;CA[i*3+1]=a.y;CA[i*3+2]=a.z}}}
  return {L,seq:seq.join(''),CA,BB,chains:[...new Set(atoms.map(a=>a.c))],atoms:atoms.map(a=>[a.a,a.r,a.c,a.s,a.x,a.y,a.z,a.o,a.b,a.e])}}
const OPS={logo:opLogo,consensus:opConsensus,pca:opPca,kabsch:opKabsch,structpca:opStructPca,stats:opStats,cif:opCif};
if(typeof self!=='undefined'&&typeof self.postMessage==='function'&&typeof importScripts==='function')self.onmessage=e=>{const m=e.data;try{const r=OPS[m.op](m);const tr=[];for(const v of Object.values(r))if(v&&v.buffer instanceof ArrayBuffer&&v.byteLength)tr.push(v.buffer);self.postMessage({id:m.id,rev:m.rev,ok:true,result:r},tr)}catch(err){self.postMessage({id:m.id,rev:m.rev,ok:false,error:String(err&&err.message||err)})}};
if(typeof module!=='undefined')module.exports=OPS;
