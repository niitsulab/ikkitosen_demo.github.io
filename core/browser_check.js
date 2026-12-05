// Feature check (design 03 8.1).  `missing` = the app cannot work; `warnings` = a feature is limited (WebGL2 absent: 3D falls back).
export function checkBrowser(){
  const missing=[], warnings=[];
  const need=(name,ok)=>{ if(!ok) missing.push(name); };
  need('ES modules',true); need('fetch',typeof fetch==='function'); need('AbortController',typeof AbortController==='function'); need('structuredClone',typeof structuredClone==='function');
  need('<dialog>',typeof HTMLDialogElement==='function'&&typeof HTMLDialogElement.prototype.showModal==='function');
  need('CSS :is()',!!(window.CSS&&CSS.supports('selector(:is(a))'))); need('CSS grid',!!(window.CSS&&CSS.supports('display','grid')));
  need('Web Workers',typeof Worker==='function'); need('Blob',typeof Blob==='function'); need('matchMedia',typeof matchMedia==='function');
  try{ const c=document.createElement('canvas'); if(!c.getContext('webgl2')) warnings.push('WebGL2 is not available: 3D views use the software fallback'); }catch{ warnings.push('WebGL2 probe failed'); }
  if(!(window.CSS&&CSS.supports('selector(:has(a))'))) warnings.push('CSS :has() is not supported: some highlights are simplified');
  try{ localStorage.setItem('ikki.probe','1'); localStorage.removeItem('ikki.probe'); }catch{ warnings.push('Browser storage is blocked: settings will not be remembered'); }
  return {ok:!missing.length,missing,warnings};
}
