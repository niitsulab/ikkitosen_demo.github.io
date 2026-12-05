/* All rows are represented. PNG/preview drawing is off-thread and capped at 4K.
   SVG uses vector row text and run-length mutation bands, never one DOM node/cell. */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function layoutSequence132(count,length,optimal=true){
 const nameW=210,cw=13,rowH=23,head=52,blockW=Math.max(760,nameW+length*cw+22),gap=28;
 const across=optimal&&count>150?Math.max(1,Math.min(32,Math.ceil(Math.sqrt(count*rowH*1.6/blockW)))):1;
 const per=Math.max(1,Math.ceil(count/across)),bh=head+(per+1)*rowH+8;
 return {nameW,cw,rowH,head,blockW,across,per,bh,w:across*blockW+(across-1)*gap,h:bh+38,gap};
}
export async function sequenceSVGData127(data,signal,progress){
 const {rows,consensus,columns,background=true,picked=[],optimal=true,raster=false,preview=false}=data;
 if(!rows.length||!columns.length)throw Error('Load sequences first');
 if(rows.length*columns.length>12000000)throw Error('Sequence export exceeds 12 million cells. Export a smaller saved group.');
 const L=columns.length,lo=layoutSequence132(rows.length,L,optimal),{nameW,cw,rowH,head,blockW,across,per,bh,w,h,gap}=lo,chosen=new Set(picked),parts=[];let size=0;
 const append=t=>{size+=t.length;if(size>48*1024*1024)throw Error('SVG exceeds 48 MiB. PNG uses a bounded renderer; save groups for separate vector figures.');parts.push(t);};
 const bitmap=raster&&typeof OffscreenCanvas!=='undefined';let canvas,g,scale=1;
 if(bitmap){scale=Math.min((preview?960:3840)/w,(preview?540:2160)/h);canvas=new OffscreenCanvas(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));g=canvas.getContext('2d');g.scale(scale,scale);if(background){g.fillStyle='#fff';g.fillRect(0,0,w,h);}}
 const rect=(x,y,ww,hh,fill)=>{if(bitmap){g.fillStyle=fill;g.fillRect(x,y,ww,hh);}else append(`<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="${fill}"/>`);};
 const text=(x,y,value,{fill='#273649',font=13,mono=false,width=null}={})=>{if(bitmap){g.fillStyle=fill;g.font=font+'px '+(mono?'monospace':'Arial,sans-serif');if(width!==null){const tw=g.measureText(value).width||1;g.save();g.translate(x,y);g.scale(width/tw,1);g.fillText(value,0,0);g.restore();}else g.fillText(value,x,y);}else append(`<text x="${x}" y="${y}" font-family="${mono?'monospace':'Arial,sans-serif'}" font-size="${font}" fill="${fill}"${width!==null?` textLength="${width}" lengthAdjust="spacingAndGlyphs"`:''}>${esc(value)}</text>`);};
 if(!bitmap)append(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" data-total-rows="${rows.length}">${background?`<rect width="${w}" height="${h}" fill="#fff"/>`:''}`);
 for(let block=0;block<across;block++){
  const ox=block*(blockW+gap),start=block*per,end=Math.min(rows.length,start+per);if(start>=end)break;
  text(ox+12,22,`Sequence ensemble / ${start+1}-${end} of ${rows.length}`,{font:15});
  for(let j=0;j<L;j+=Math.max(1,Math.ceil(L/160)))text(ox+nameW+j*cw,41,String(columns[j].auth??j+1),{font:9,fill:'#778596'});
  const all=[{id:'consensus127',name:'Consensus',sequence:consensus},...rows.slice(start,end)];
  if(!bitmap)append(`<defs><clipPath id="names132_${block}"><rect x="${ox}" width="${nameW-10}" height="${h}"/></clipPath></defs>`);
  for(let i=0;i<all.length;i++){
   if(signal?.aborted)throw new DOMException('Export cancelled','AbortError');const row=all[i],y=head+i*rowH,seq=(row.sequence||'').padEnd(L,'-').slice(0,L);
   if(background)rect(ox,y,blockW,rowH,i===0?'#eeedf5':chosen.has(row.id)?'#e8f5f5':i%2?'#fbfcfe':'#f3f6fa');
   if(i){let a=-1;for(let j=0;j<=L;j++){if(j<L&&seq[j]!==consensus[j]){if(a<0)a=j;}else if(a>=0){rect(ox+nameW+a*cw,y+2,(j-a)*cw,rowH-3,'#d9cdef');a=-1;}}}
   if(bitmap){g.save();g.beginPath();g.rect(ox,0,nameW-10,h);g.clip();}else append(`<g clip-path="url(#names132_${block})">`);
   text(ox+12,y+16,row.name||row.id,{font:11,fill:'#33496a'});if(bitmap)g.restore();else append('</g>');
   text(ox+nameW+1,y+16,seq,{mono:true,width:Math.max(1,L*cw-2)});
   if(i%200===0){progress?.((start+i)/rows.length);await new Promise(r=>setTimeout(r,0));}
  }
 }
 text(12,h-10,`${rows.length} sequences / ${L} aligned positions. All rows included; use SVG and zoom for large ensembles.`,{font:11,fill:'#68798e'});
 if(bitmap){const blob=await canvas.convertToBlob({type:'image/png'}),buf=await blob.arrayBuffer();canvas.width=canvas.height=1;return {w,h,png:buf,rows:rows.length,totalRows:rows.length,raster132:true};}
 append('</svg>');return {w,h,svg:parts.join(''),rows:rows.length,totalRows:rows.length};
}
