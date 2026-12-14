// undo / redo: a list of whole-state snapshots with a cursor.
// A snapshot is { P, ps } (params + the selected preset, which is the reset
// baseline). Callers decide when a step ends (release of a drag, a pause in
// typing, a button press) and call commit(); identical states are skipped,
// so committing too often is harmless.

import { DEFAULTS } from './params.js';

const KEYS = Object.keys(DEFAULTS);

function same(a, b){
  if(!a || !b || a.ps !== b.ps) return false;
  for(const k of KEYS) if(a.P[k] !== b.P[k]) return false;
  return true;
}
const copy = s => ({ P: { ...s.P }, ps: s.ps });

export function createHistory(limit = 50){
  let list = [], at = -1;
  return {
    reset(state){ list = [copy(state)]; at = 0; },
    // returns true when a new step was recorded
    commit(state){
      if(same(list[at], state)) return false;
      list = list.slice(0, at + 1);
      list.push(copy(state));
      if(list.length > limit) list.shift();
      at = list.length - 1;
      return true;
    },
    undo(){ return at > 0 ? copy(list[--at]) : null; },
    redo(){ return at < list.length - 1 ? copy(list[++at]) : null; },
    canUndo(){ return at > 0; },
    canRedo(){ return at < list.length - 1; },
  };
}
