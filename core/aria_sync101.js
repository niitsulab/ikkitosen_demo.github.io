// r10.1: keep aria-selected in step with .active for the tab groups that only used a CSS class (Toggles already carry aria-pressed).
const GROUPS='.inspector-tabs121,.analysis-inspector-tabs121,.main-views121,.domain-bar121,#somaLeftTabs136,.soma-analysis-nav141';
let queued=false;
function sync(){
  queued=false;
  for(const g of document.querySelectorAll(GROUPS)){
    if(!g.hasAttribute('role'))g.setAttribute('role','tablist');
    for(const b of g.children){
      if(b.tagName!=='BUTTON')continue;
      if(!b.hasAttribute('role'))b.setAttribute('role','tab');
      const on=String(b.classList.contains('active'));
      if(b.getAttribute('aria-selected')!==on)b.setAttribute('aria-selected',on);
    }
  }
}
const q=()=>{if(!queued){queued=true;requestAnimationFrame(sync)}};
export function installAriaSync101(){
  new MutationObserver(q).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  q();
}
