// SomaTO Data / System cards (E3): meaningful digits in the Frame dt / Initial time fields, sample-set Systems without a ps axis,
// and the card colour swatch.  The value that is sent to the server and stored is never the rounded one unless the user typed it.
const SIG=6;
/** 2.000000065699 -> "2", 0.0200000001 -> "0.02": 6 significant digits, no trailing zeros */
export const fmtSig=v=>{ const n=Number(v); return Number.isFinite(n)?String(Number(n.toPrecision(SIG))):String(v??''); };

export function installDataView(ctrl){
  const base=ctrl.renderCards.bind(ctrl);
  ctrl.renderCards=(...a)=>{ const out=base(...a); decorateCards(ctrl); return out; };
  decorateCards(ctrl);
}
function decorateCards(ctrl){
  for(const sys of ctrl.systems){
    const card=ctrl.root.querySelector(`.system-card[data-id="${CSS.escape(sys.id)}"]`); if(!card) continue;
    for(const [field,raw] of [['dt',sys.dt],['t0',sys.t0]]){
      const input=card.querySelector(`[data-field="${field}"]`); if(!input) continue;
      input.dataset.raw=String(raw); input.dataset.shown=fmtSig(raw); input.value=input.dataset.shown;
    }
    if(!card.dataset.rawGuard){                       // Apply (also the programmatic click of "Apply / add layer") sends the stored value while the field still shows its rounded form
      card.dataset.rawGuard='1';
      card.addEventListener('click',e=>{
        if(!e.target.closest?.('[data-action="apply"]')) return;
        const swapped=[];
        for(const input of card.querySelectorAll('input[data-raw]')) if(input.value===input.dataset.shown){ swapped.push([input,input.value]); input.value=input.dataset.raw; }
        if(swapped.length) setTimeout(()=>{ for(const [i,v] of swapped) if(i.value===i.dataset.raw) i.value=v; },0);   // after the whole event: the handlers read the field synchronously
      },{capture:true,signal:ctrl.signal});
    }
    if(sys.time_kind==='samples'){                    // a sample set has frame numbers, not a time axis
      card.dataset.samples='true'; card.querySelector('[data-field="dt"]')?.closest('.two')?.setAttribute('hidden','');
      const info=card.querySelector(':scope > small'); if(info) info.textContent=`${Number(sys.atoms||0).toLocaleString()} atoms / ${Number(sys.frames||0).toLocaleString()} samples (no time axis)`;
    }
  }
}
