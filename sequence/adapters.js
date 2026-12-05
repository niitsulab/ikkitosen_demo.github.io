// E4: the app-specific half of the SelectionController (which state fields mirror a selection, how 3D is refreshed).
import {$,toast} from '../common.js';
import {undo} from '../core/undo.js';
import {announce} from '../core/ui.js';
import {SelectionController,keysToHighlight} from './selection.js';
export function ensureSelection(ctrl,app){
  if(ctrl.selection) return ctrl.selection;
  const safe=p=>p?.catch?.(e=>{ if(!ctrl.closed&&e?.name!=='AbortError') toast(e.message||String(e)); });
  const adapter=app==='somato'?{
    undo,announce,
    write(sid,keys){ const s=ctrl.s; (s.residueSelections??={})[sid]=keys; (s.highlights??={})[sid]=keysToHighlight(keys); s.focus=sid; },
    refresh(){ if(!ctrl.playing) safe(ctrl.requestFrame()); ctrl.changed(); }
  }:{
    undo,announce,
    write(sid,keys){ const s=ctrl.s; (s.residueSelections??={})[sid]=keys; const t=keysToHighlight(keys); s.highlight=t; const i=$('highlightResidues'); if(i) i.value=t; s.fadeOthers=keys.length>0; },
    refresh(){ safe(ctrl.rebuild(false)); ctrl.changed(); }
  };
  return ctrl.selection=new SelectionController(ctrl,adapter);
}
