import {api} from './common.js';
import {decode} from './geometry.js';
async function fallback127(buffer,signal){const p=decode(buffer),d=p.meta,m=p.arrays.sequence_u8,L=d.columns.length;delete d.fields;const decoder=new TextDecoder('ascii');for(let i=0;i<d.rows.length;i++){if(signal?.aborted)throw new DOMException('Cancelled','AbortError');d.rows[i].sequence=decoder.decode(m.subarray(i*L,(i+1)*L));if(!d.rows[i].full_sequence)d.rows[i].full_sequence=d.rows[i].sequence;if(i%256===0)await new Promise(r=>setTimeout(r,0));}return d;}
export async function sequenceTable127(body,signal){
 const res=await api('/api/sequences127/packet',body,{raw:true,signal}),buffer=await res.arrayBuffer();let worker;
 try{worker=new Worker(new URL('./sequence_codec127.js',import.meta.url),{type:'module'});}catch{return fallback127(buffer,signal);}
 return new Promise((resolve,reject)=>{let done=false;
 const finish=(error,data)=>{if(done)return;done=true;clearTimeout(timer);worker.terminate();signal?.removeEventListener('abort',abort);error?reject(error):resolve(data);};
 const abort=()=>finish(new DOMException('Cancelled','AbortError'));const timer=setTimeout(()=>finish(Error('Sequence decoding timed out')),45000);
 worker.onmessage=e=>finish(e.data.error?Error(e.data.error):null,e.data.data);worker.onerror=e=>finish(Error(e.message));
 signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}worker.postMessage({id:1,buffer},[buffer]);
 });
}
