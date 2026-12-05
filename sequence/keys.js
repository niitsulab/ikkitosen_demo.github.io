// E4: the one residue-key definition and the old-key migration.  No imports, so core/state.js can use it.
/** The only key definition.  A blank chain is written '_' (old builds wrote ':12' and 'undefined:12'). */
export const residueKey=r=>`${(r.chain==null?'':String(r.chain)).trim()||'_'}:${r.auth}${r.ins||''}`;
export function normalizeKey(k){ if(typeof k!=='string') return k; const i=k.indexOf(':'); if(i<0) return k; const c=k.slice(0,i).trim(); return ((c===''||c==='undefined'||c==='null')?'_':c)+k.slice(i); }
export const normalizeKeys=a=>[...new Set((a||[]).map(normalizeKey).filter(k=>typeof k==='string'&&k))];
/** The 3D highlight text is the keys joined by ';' (geometry.selected() also treats chain '_' as an empty chain). */
export const keysToHighlight=keys=>keys.join(';');
/** Saved sessions: fix the old keys in place (design 7.7). */
export function migrateSelections(s){
  if(!s||typeof s!=='object') return s;
  if(s.residueSelections&&typeof s.residueSelections==='object') for(const [sid,arr] of Object.entries(s.residueSelections)) s.residueSelections[sid]=normalizeKeys(Array.isArray(arr)?arr:[]);
  if(s.highlights&&typeof s.highlights==='object') for(const [sid,t] of Object.entries(s.highlights)) s.highlights[sid]=String(t||'').split(';').filter(Boolean).map(normalizeKey).join(';');
  if(Array.isArray(s.alignResidues)) s.alignResidues=normalizeKeys(s.alignResidues);
  return s;
}

