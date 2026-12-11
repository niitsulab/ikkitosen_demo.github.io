// D01: UI Font Scale. Every px font-size in the CSS is multiplied by --ui-font-scale, so the size hierarchy is preserved.
const KEY='ikki.uiFontScale',OPTS=[80,90,100,110,125,140];
const get=()=>{try{const v=+localStorage.getItem(KEY);return OPTS.includes(v)?v:100}catch{return 100}};
export function applyFontScale(p){document.documentElement.style.setProperty('--ui-font-scale',String(p/100));document.documentElement.dataset.fontScale=String(p);window.dispatchEvent(new Event('ikki-fontscale'));}
export function installFontScale(){
 applyFontScale(get());
 const host=document.getElementById('themeButton');if(!host||document.getElementById('fontScaleSelect'))return;
 const s=document.createElement('select');s.id='fontScaleSelect';s.title='UI font size';s.setAttribute('aria-label','UI font size');
 s.innerHTML=OPTS.map(v=>'<option value="'+v+'">'+v+'%</option>').join('');s.value=String(get());
 s.onchange=()=>{const v=+s.value;try{localStorage.setItem(KEY,String(v))}catch{}applyFontScale(v);};
 host.before(s);
}
