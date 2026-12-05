import {decode,buildMesh} from './geometry.js';
self.onmessage=e=>{try{const mesh=buildMesh(decode(e.data.buffer),e.data.options);self.postMessage({id:e.data.id,mesh},[mesh.opaque.buffer,mesh.transparent.buffer]);}catch(err){self.postMessage({id:e.data.id,error:err.message})}};

self.postMessage({ready:true});
