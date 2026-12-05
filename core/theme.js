// Theme (design 03 5.6 / 5.7): preference system | light | dark, applied to <html data-theme> and (stage 1-2) <body data-theme>.
import {prefs} from './prefs.js';
const mq=matchMedia('(prefers-color-scheme: light)');
const NEXT={system:'light',light:'dark',dark:'system'}, NAME={system:'System',light:'Light',dark:'Dark'};
let onChange=null, cache=null;
export const preference=()=>{ const p=prefs.get('theme'); return p==='light'||p==='dark'?p:'system'; };
export const effective=(p=preference())=>p==='system'?(mq.matches?'light':'dark'):p;
export function setPreference(p){ if(!NEXT[p]) p='system'; prefs.set('theme',p); return p; }
export const cycle=()=>setPreference(NEXT[preference()]);
export function label(p=preference()){ return {text:`Theme: ${NAME[p]}`,aria:`Theme: ${NAME[p]}. Switch to ${NAME[NEXT[p]]}.`}; }
export function apply(){
  const p=preference(), eff=effective(p), r=document.documentElement;
  r.dataset.theme=eff; r.dataset.themePref=p; document.body.dataset.theme=eff; cache=null;
  const b=document.getElementById('themeButton'); if(b){ const l=label(p); b.textContent=l.text; b.setAttribute('aria-label',l.aria); b.title='Click to switch: System / Light / Dark'; }
  return eff;
}
/** the shell registers what must happen after an OS-driven change (viewer.light, plots ...) */
export function onThemeChange(fn){ onChange=fn; }
mq.addEventListener('change',()=>{ if(preference()==='system'){ apply(); onChange?.(effective()); } });
/** CSS variables for canvas / SVG code (re-read after every theme change) */
export const tokens=()=>cache??=Object.fromEntries(['--bg','--panel','--fg','--muted','--line','--accent','--seq-bg','--seq-text','--seq-sel-bg','--seq-sel-text','--seq-unsel-text','--focus']
  .map(k=>[k.slice(2),getComputedStyle(document.documentElement).getPropertyValue(k).trim()]));
// WCAG 2.x contrast
const hex=h=>{ h=h.replace('#',''); if(h.length===3) h=[...h].map(c=>c+c).join(''); return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255); };
const lin=c=>c<=0.03928?c/12.92:((c+0.055)/1.055)**2.4;
export const lum=h=>{ const [r,g,b]=hex(h).map(lin); return 0.2126*r+0.7152*g+0.0722*b; };
export const contrast=(a,b)=>{ const x=lum(a),y=lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
export function readableText(bg,{light='#ffffff',dark='#0b1520'}={}){ const cl=contrast(bg,light),cd=contrast(bg,dark); const best=cl>=cd?[light,cl]:[dark,cd]; return {color:best[0],ratio:best[1],ok:best[1]>=4.5}; }
