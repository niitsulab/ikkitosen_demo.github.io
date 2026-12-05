import {decode} from './geometry.js';
self.onmessage=e=>{try{const p=decode(e.data.buffer),d=p.meta,a=p.arrays.sequence_u8,L=d.columns.length,td=new TextDecoder('ascii');
for(let i=0;i<d.rows.length;i++){const row=d.rows[i];row.sequence=td.decode(a.subarray(i*L,(i+1)*L));row.full_sequence??=row.sequence;}
delete d.fields;self.postMessage({id:e.data.id,data:d});}catch(err){self.postMessage({id:e.data.id,error:err.message});}};
