// R10 S10-06: Fit protein / Fit visible geometry / Fit simulation box / Center selected residues (Display pane).
export function installView10(ctrl){
 const root=ctrl.root,v=ctrl.viewer;if(!v||root.querySelector('#somaFit10'))return;
 const host=root.querySelector('.center10-main')||root.querySelector('.box126');if(!host)return;
 const row=document.createElement('div');row.id='somaFit10';row.className='fit10';
 row.innerHTML='<label>Camera</label><div class="fit10-grid"><button type="button" data-f="protein">Fit protein</button><button type="button" data-f="visible">Fit visible</button><button type="button" data-f="box">Fit simulation box</button><button type="button" data-f="residues">Center selected residues</button></div>';
 host.before(row);
 const setFit=mode=>{v.fitMode=mode;v.zoom=1;v.pan=[0,0];v.request();ctrl.changed();};
 row.addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;const f=b.dataset.f;
  if(f==='residues'){const sel=root.querySelector('#centerMode110');if(sel){sel.value='residues';sel.dispatchEvent(new Event('change',{bubbles:true}));}return;}
  if(f==='box'&&!ctrl.s.boxVisible)root.querySelector('#somaBoxToggle')?.click?.();
  setFit(f);row.querySelectorAll('[data-f]').forEach(x=>x.classList.toggle('active',x.dataset.f===f));},{signal:ctrl.signal});
 ctrl.setFit10=setFit;
}
