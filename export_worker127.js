import {sequenceSVGData127} from './export_sequence127.js';
self.onmessage=async e=>{try{const result=await sequenceSVGData127(e.data,null,progress=>self.postMessage({progress}));self.postMessage({result},result.png?[result.png]:[]);}catch(err){self.postMessage({error:err.message})}};
