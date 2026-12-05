// E5 / design 03 A-1.7 (Rev2 5A): State / Generation fields are only tidied (one row, equal widths, "(optional)").  Nothing is removed or renamed,
// ids and the saved keys (importOptions121.state / .generation) are unchanged, so the API payload (state, generation) is unchanged.
export function installDataTidy(ctrl){
  const box=ctrl.root.querySelector('.load-options121'); if(!box) return;
  const st=box.querySelector('#loadState121'), gen=box.querySelector('#loadGeneration121');
  const row=st?.closest('.two'); if(row&&gen&&row.contains(gen)) row.classList.add('state-gen143');
  for(const i of [st,gen]){ const l=i?.closest('label'); if(!l) continue; l.classList.add('optional143'); if(!l.querySelector('.opt143')){ const o=Object.assign(document.createElement('span'),{className:'opt143',textContent:'(optional)'}); const t=[...l.childNodes].find(n=>n.nodeType===3&&n.textContent.trim()); (t||l.firstChild).after?.(o); } }
  for(const i of box.querySelectorAll('.two')) i.classList.add('import-grid143');
}
