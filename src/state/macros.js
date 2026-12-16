// simple mode's three macro sliders. Each one moves several real params at
// once, so a link or JSON made in simple mode is an ordinary state and studio
// mode shows the exact numbers. Nothing here is stored: the slider position is
// UI state, worked out from the params.
//
// A slider runs from -1 to +1. Every field it drives follows a curve through
// three points: (-1, lo) (s0, v0) (+1, hi), straight between them, where v0 is
// the field's value when the slider was last picked up at s0. So:
//   - each field only ever moves one way as the slider moves (monotonic);
//   - picking the slider up never changes anything, and putting it back where
//     it was gives the same values (reversible);
//   - lo and hi stretch to take in v0 when the look sits outside them.
// s0 itself is read from the params: how far the macro's first live field sits
// from the selected look's value, toward lo or hi. A look as picked reads 0,
// the middle of the slider.
//
// Amounts where 0 means "off" (grain, dust, flecks, misregistration,
// turbulence) are `amt` fields: at 0 they are not touched, and above 0 they
// never go lower than AMT_FLOOR of where they started. So a slider never
// switches an effect on or off; the section switches stay the user's.
//
// Which fields are live depends on what is switched on (the gates below), so
// the same slider means "dot size and misregistration" on a print look,
// "refraction" on a glass look and "glow spread" on a light look.

import { UI } from '../ui/controls.js';
import { snap } from './mutate.js';

const AMT_FLOOR = 0.2;

const cmyk = P => P.htOn && P.printMode !== 'riso';
const riso = P => P.htOn && P.printMode === 'riso';
const print = P => P.htOn;
const glass = P => P.fgOn;
const streaks = P => P.srcMode === 'streaks';
const glow = P => P.srcMode === 'glow';
const blobs = P => P.srcMode === 'blobs';
const figure = P => P.srcMode === 'figure';
const grain = P => P.grainAmt > 0;
const press = P => P.textOn && P.lpOn;
// no print, glass or light effect: the colour field itself is the look
const plain = P => !P.htOn && !P.fgOn && !streaks(P) && !glow(P);
const always = () => true;

// k: param, on: gate, lo / hi: values at the two ends, amt: 0 means off.
// The first live field of a macro is the one its position is read from.
export const MACROS = {
  // the look's defining effect, made stronger or weaker
  strength: [
    { k: 'dotGain',       on: cmyk,    lo: 0.7,  hi: 1.7 },
    { k: 'dotMax',        on: cmyk,    lo: 1.0,  hi: 1.9 },
    { k: 'inkOpacity',    on: cmyk,    lo: 0.55, hi: 1 },
    { k: 'turbAmt',       on: cmyk,    hi: 35,  amt: true },
    { k: 'risoDensity',   on: riso,    lo: 0.6,  hi: 1.5 },
    { k: 'risoGrain',     on: riso,    lo: 0.05, hi: 0.85 },
    { k: 'misreg',        on: print,   hi: 14,  amt: true },
    { k: 'fgRefract',     on: glass,   lo: 15,   hi: 240 },
    { k: 'fgDispersion',  on: glass,   lo: 0,    hi: 0.9 },
    { k: 'fgShade',       on: glass,   lo: 0.05, hi: 0.85 },
    { k: 'streakWidth',   on: streaks, lo: 8,    hi: 55 },
    { k: 'streakRainbow', on: streaks, lo: 0,    hi: 1 },
    { k: 'srcContrast',   on: glow,    lo: -40,  hi: 60 },
    { k: 'glowWarp',      on: glow,    lo: 0,    hi: 0.7 },
    { k: 'srcContrast',   on: plain,   lo: -40,  hi: 70 },
  ],
  // wear: grain, specks, ragged dots, uneven ink
  grit: [
    { k: 'grainAmt',   on: always, hi: 0.7,  amt: true },
    { k: 'roughness',  on: cmyk,   lo: 0,    hi: 0.9 },
    { k: 'sizeJitter', on: cmyk,   lo: 0,    hi: 0.7 },
    { k: 'posJitter',  on: cmyk,   lo: 0,    hi: 0.55 },
    { k: 'risoMottle', on: riso,   lo: 0,    hi: 0.8 },
    { k: 'risoTooth',  on: riso,   lo: 0,    hi: 0.8 },
    { k: 'fgFrost',    on: glass,  lo: 0,    hi: 26 },
    { k: 'dust',       on: always, hi: 0.8,  amt: true },
    { k: 'fleck',      on: always, hi: 0.85, amt: true },
    { k: 'lpUneven',   on: press,  lo: 0.05, hi: 0.9 },
  ],
  // pattern size: dots, ribs, blobs, the glow, grain
  scale: [
    { k: 'cell',      on: cmyk,  lo: 3,  hi: 22 },
    { k: 'fgWidth',   on: glass, lo: 8,  hi: 100 },
    { k: 'blobScale', on: blobs, lo: 20, hi: 140 },
    { k: 'blobSoft',  on: blobs, lo: 5,  hi: 110 },
    { k: 'glowSize',  on: glow,  lo: 25, hi: 140 },
    { k: 'figSize',   on: figure, lo: 30, hi: 200 },
    { k: 'grainSize', on: grain, lo: 1,  hi: 4 },
  ],
};
export const MACRO_IDS = Object.keys(MACROS);

const DEF = {};
for(const defs of Object.values(UI)) for(const d of defs) if(d.t === 'range') DEF[d.k] = d;

// the fields a macro moves right now (one entry per param)
export function liveFields(id, P){
  const seen = new Set();
  return MACROS[id].filter(f => {
    if(seen.has(f.k) || !f.on(P) || (f.amt && P[f.k] === 0)) return false;
    seen.add(f.k);
    return true;
  });
}

// the two ends of a field's curve, stretched to take in v
function ends(f, v){
  const lo = f.amt ? v * AMT_FLOOR : Math.min(f.lo, v);
  const hi = Math.max(f.hi, v);
  return { lo, hi };
}

// where v sits on a field's curve around b (the look's value): -1 .. 1
function posOf(f, b, v){
  const { lo, hi } = ends(f, b);
  if(v >= b) return hi > b ? Math.min(1, (v - b) / (hi - b)) : 0;
  return b > lo ? Math.max(-1, (v - b) / (b - lo)) : 0;
}

// the slider position for the current params against the look (base)
export function readPos(id, P, base){
  if(!base) return 0;
  for(const f of liveFields(id, P)){
    const b = base[f.k];
    if(typeof b !== 'number' || (f.amt && b === 0)) continue;
    return posOf(f, b, P[f.k]);
  }
  return 0;
}

// an anchor: where the slider was picked up and what the fields were then
export function anchor(id, P, base){
  const s0 = readPos(id, P, base);
  const vals = {};
  for(const f of liveFields(id, P)) vals[f.k] = P[f.k];
  return { id, s0, vals };
}

// the params for slider position s, from an anchor
export function applyMacro(P, A, s){
  const out = { ...P };
  for(const f of liveFields(A.id, P)){
    if(!(f.k in A.vals)) continue;
    const v0 = A.vals[f.k];
    if(s === A.s0){ out[f.k] = v0; continue; }
    const { lo, hi } = ends(f, v0);
    let v = s > A.s0
      ? v0 + (hi - v0) * (s - A.s0) / (1 - A.s0)
      : v0 + (lo - v0) * (A.s0 - s) / (1 + A.s0);
    const d = DEF[f.k];
    if(d) v = snap(d, v);
    // an amount above 0 stays above 0
    if(f.amt && v0 > 0 && v <= 0) v = d ? d.step : v0 * AMT_FLOOR;
    out[f.k] = v;
  }
  return out;
}

// the look's own values for a macro's live fields (the reset button)
export function resetMacro(P, id, base){
  const out = { ...P };
  for(const f of liveFields(id, P)){
    const b = base[f.k];
    if(typeof b !== 'number' || (f.amt && b === 0)) continue;
    out[f.k] = b;
  }
  return out;
}

// whether any live field differs from the look
export function macroMoved(id, P, base){
  return liveFields(id, P).some(f => typeof base[f.k] === 'number' && !(f.amt && base[f.k] === 0) && P[f.k] !== base[f.k]);
}

// a fingerprint of the fields a macro drives: when it changes behind the
// slider's back (a new look, undo, studio, shuffle), the slider re-reads
export function signature(id, P){
  return liveFields(id, P).map(f => f.k + '=' + P[f.k]).join('|');
}
