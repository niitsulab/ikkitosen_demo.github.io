/* WCAG 2.x contrast helpers (E6).  Pure functions except effectiveBackground(): used by every sequence renderer (DOM cells, ribbon letters, canvas)
   and by the tests.  Derived from the frozen 1.0.39 helper (legacy/v1039/static/contrast1039.js) and extended with ensureReadable(). */
export const WCAG_AA=4.5;
const MARGIN=0.05;                        // guard against rounding in other tools
const lin=c=>{c/=255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)};
export const luminance=([r,g,b])=>0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b);
export const contrast=(a,b)=>{const la=luminance(a),lb=luminance(b),hi=Math.max(la,lb),lo=Math.min(la,lb);return (hi+0.05)/(lo+0.05)};
export const clamp255=v=>Math.max(0,Math.min(255,Math.round(v)));
export const rgbHex=rgb=>'#'+rgb.map(v=>clamp255(v).toString(16).padStart(2,'0')).join('');
export function parseColor(text){
 const s=String(text||'').trim().toLowerCase();let m;
 if((m=s.match(/^#([0-9a-f]{3})$/)))return [...m[1]].map(x=>parseInt(x+x,16)).concat(1);
 if((m=s.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/)))return [0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)).concat(m[2]?parseInt(m[2],16)/255:1);
 if((m=s.match(/^rgba?\(([^)]+)\)$/))){const p=m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);if(p.length>=3&&p.slice(0,3).every(Number.isFinite))return [p[0],p[1],p[2],p.length>3&&Number.isFinite(p[3])?p[3]:1]}
 return null;
}
/** Composite colour `fg` (rgb) at `alpha` over opaque `bg` (rgb). */
export const blend=(fg,bg,alpha)=>{const a=Math.max(0,Math.min(1,alpha));return [0,1,2].map(i=>clamp255(fg[i]*a+bg[i]*(1-a)))};
export const DARK_TEXT=[16,32,51],LIGHT_TEXT=[247,251,255];
/** Text colour (rgb array) with >= 4.5:1 on `bg`.  `prefer` is tried best-first; pure black/white is the
    last resort, which can always reach 4.58:1 (the worst case, bg luminance 0.179). */
export function readableTextRGB(bg,{prefer=[DARK_TEXT,LIGHT_TEXT],min=WCAG_AA}={}){
 const need=min+MARGIN,ranked=[...prefer].sort((a,b)=>contrast(b,bg)-contrast(a,bg));
 if(ranked.length&&contrast(ranked[0],bg)>=need)return ranked[0];
 const black=[0,0,0],white=[255,255,255];return contrast(black,bg)>=contrast(white,bg)?black:white;
}
export const readableText=(bg,opts)=>rgbHex(readableTextRGB(bg,opts));
/** Cell paint for a block of colour `rgb` drawn over page colour `page`.  A faded state (`alpha`<1) is
    expressed by blending the block toward the page, never by lowering the text alpha, so the letter is
    always chosen against the colour that is really visible. */
export function paintCell(rgb,{page=[255,255,255],alpha=1,prefer,min}={}){
 const fill=alpha>=1?rgb.map(clamp255):blend(rgb,page,alpha),text=readableTextRGB(fill,{prefer,min});
 return {fill,text:rgbHex(text),textRGB:text,ratio:contrast(text,fill)};
}
/** Effective colour of a (possibly translucent) layer stack, bottom first; first layer must be opaque. */
export function compose(layers){let out=layers[0].slice(0,3);for(const l of layers.slice(1)){const a=l.length>3?l[3]:1;out=blend(l,out,a)}return out}
export const AA_PAGE={dark:[11,19,32],light:[246,248,252]};   // canvas page colours used by SequenceCanvas126

/** Colour of an element's visible background: translucent layers are composed bottom-up; `page` is the fallback. */
export function effectiveBackground(el,page=AA_PAGE.light){
 const chain=[];for(let n=el;n&&n.nodeType===1;n=n.parentElement)chain.push(n);
 let bg=null;const layers=[];
 for(const n of chain){const c=parseColor(getComputedStyle(n).backgroundColor);if(c&&c[3]>0){layers.push(c);if(c[3]>=1){bg=c.slice(0,3);break}}}
 let out=bg||page.slice(0,3);for(const c of layers.filter(l=>l[3]<1).reverse())out=blend(c,out,c[3]);
 return out;
}
/** Dimmest text colour (fg blended toward bg) that still has >= `min` contrast against `bg`; falls back to the best readable colour. */
export function dimmestReadable(fg,bg,{min=WCAG_AA}={}){
 const need=min+MARGIN;
 if(contrast(fg,bg)<need)return readableTextRGB(bg,{prefer:[fg,DARK_TEXT,LIGHT_TEXT],min});
 for(let share=0.5;share<1;share+=0.02){const c=blend(fg,bg,share);if(contrast(c,bg)>=need)return c}
 return fg;
}
/** `fg` nudged toward black or white (whichever reaches the target first) until it has >= `min` contrast on `bg`: keeps the hue of an identity colour, only as dark/light as needed. */
export function ensureReadable(fg,bg,{min=WCAG_AA}={}){
 const need=min+MARGIN;if(contrast(fg,bg)>=need)return fg.slice(0,3).map(clamp255);
 const toward=contrast([0,0,0],bg)>=contrast([255,255,255],bg)?[0,0,0]:[255,255,255];
 for(let t=0.05;t<=1.0001;t+=0.05){const c=blend(toward,fg,t);if(contrast(c,bg)>=need)return c}
 return toward;
}
/** CSS colour text of an rgb array. */
export const rgbCss=rgb=>`rgb(${rgb.slice(0,3).map(clamp255).join(',')})`;
