// variations: make a nearby design from the current one.
// Every change stays inside the control's own min / max / step (the defs in
// controls.js) and only touches params that matter right now: the visible
// controls of the active source mode, effects that are switched on, and
// amounts that are already above zero (a 0 there means "off", and switching an
// effect on is the user's call). The user's content (canvas size, text,
// screenshot, export scale) is never touched.

import { UI } from '../ui/controls.js';
import { CONTENT_KEYS } from './params.js';

// sections a variation may touch, and whether the section is live
const GATES = {
  'g-source': () => true,
  'g-halftone': p => p.htOn,
  'g-glass': p => p.fgOn,
  'g-grunge': () => true,
  'g-grain': p => p.grainAmt > 0,
};
export const VARY_SECTIONS = Object.keys(GATES);

// 0 = this layer is off; leave it off
const OFF_AT_ZERO = new Set(['posterize', 'misreg', 'turbAmt', 'fleck', 'dust', 'grainAmt']);
// selects worth flipping when shaking; the source mode stays (its colors and
// numbers are tuned to it, and "image" needs an upload)
const FLIP_SELECTS = new Set(['shape', 'fgPattern']);
// keep the preview fast: very fine dots multiply the halftone work
const FLOOR = { cell: 5 };
// counts that change what is printed, not how: left to the user
const FIXED = new Set(['risoCount']);

const rand = (a, b) => a + Math.random() * (b - a);
function gauss(){
  let u = 0, v = 0;
  while(!u) u = Math.random();
  while(!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function decimals(step){ return (String(step).split('.')[1] || '').length; }
export function snap(d, v){
  v = Math.min(d.max, Math.max(d.min, v));
  v = d.min + Math.round((v - d.min) / d.step) * d.step;
  return +Math.min(d.max, v).toFixed(decimals(d.step));
}

const live = (d, P) => !(d.show && !d.show(P)) && !(d.dim && d.dim(P));

// numeric sliders that a variation may move in a section
export function numericDefs(P, gid){
  if(!GATES[gid] || !GATES[gid](P)) return [];
  return UI[gid].filter(d => d.t === 'range' && !CONTENT_KEYS.includes(d.k) && !FIXED.has(d.k)
    && live(d, P) && !(OFF_AT_ZERO.has(d.k) && P[d.k] === 0));
}

// color keys in play: visible source colors, plus paper and the inks of the
// enabled channels while the halftone is on
export function colorKeys(P){
  const src = UI['g-source'].filter(d => d.t === 'color' && live(d, P)).map(d => d.k);
  const print = [];
  if(P.htOn){
    print.push('paper');
    if(P.printMode === 'riso'){
      for(let i = 1; i <= (P.risoCount >= 3 ? 3 : 2); i++) print.push('risoInk' + i);
    } else {
      for(const c of ['c', 'm', 'y', 'k']) if(P[c + 'On']) print.push(c + 'Ink');
    }
  }
  return { src, print };
}

/* ---------- color helpers (hex <-> hsl, h in degrees) ---------- */
function hexToHsl(hex){
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if(mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToHex(h, s, l){
  h = ((h % 360) + 360) % 360 / 360;
  s = Math.min(1, Math.max(0, s)); l = Math.min(1, Math.max(0, l));
  const f = t => {
    t = (t + 1) % 1;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  const c = v => Math.round(v * 255).toString(16).padStart(2, '0');
  return '#' + c(f(h + 1 / 3)) + c(f(h)) + c(f(h - 1 / 3));
}

// harmonies as hue offsets from a base hue
const SCHEMES = [
  [0, 30, -30, 60, -60],      // analogous
  [0, 180, 30, 210, -30],     // complementary pairs
  [0, 120, 240, 60, 180],     // triad
  [0, 150, 210, 20, 170],     // split complementary
];

// a new palette for the given keys; lightness is kept, because it carries
// the composition (and drives the halftone separation)
function recolor(P, out, keys){
  if(!keys.length) return;
  const hsl = keys.map(k => hexToHsl(P[k]));
  const avgSat = hsl.reduce((a, c) => a + c[1], 0) / hsl.length;
  const r = Math.random();
  const kind = avgSat < 0.12 ? 'palette' : r < 0.4 ? 'rotate' : r < 0.82 ? 'palette' : 'swap';
  if(kind === 'rotate'){
    const dh = rand(40, 320);
    keys.forEach((k, i) => {
      const [h, s, l] = hsl[i];
      out[k] = hslToHex(h + dh + rand(-8, 8), s * rand(0.85, 1.15), l);
    });
  } else if(kind === 'palette'){
    const base = rand(0, 360);
    const sch = SCHEMES[Math.floor(Math.random() * SCHEMES.length)];
    keys.forEach((k, i) => {
      const l = hsl[i][2];
      // near-black and near-white stay quiet; mid tones carry the color
      const room = 1 - Math.abs(l - 0.5) * 1.4;
      out[k] = hslToHex(base + sch[i % sch.length] + rand(-10, 10), rand(0.3, 0.85) * room + 0.05, l);
    });
  } else {
    const vals = keys.map(k => P[k]);
    for(let i = vals.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      [vals[i], vals[j]] = [vals[j], vals[i]];
    }
    keys.forEach((k, i) => { out[k] = vals[i]; });
  }
}

function recolorPrint(P, out, keys){
  if(keys.includes('paper') && Math.random() < 0.5){
    const [, , l] = hexToHsl(P.paper);
    out.paper = hslToHex(rand(0, 360), rand(0.12, 0.45), Math.max(l, 0.8));
  }
  const inks = keys.filter(k => /Ink\d?$/.test(k));
  if(inks.length && Math.random() < 0.5){
    // rotate all inks together: a riso-like two-, three- or four-color print
    const dh = rand(30, 330);
    for(const k of inks){
      const [h, s, l] = hexToHsl(P[k]);
      out[k] = s < 0.08 ? P[k] : hslToHex(h + dh, s, l);
    }
  }
}

function jitter(P, out, defs, spread, chance = 1){
  let moved = 0;
  for(const d of defs){
    if(Math.random() > chance) continue;
    let v = snap(d, P[d.k] + gauss() * spread * (d.max - d.min));
    if(FLOOR[d.k] != null) v = Math.max(v, Math.min(P[d.k], FLOOR[d.k]));
    if(v !== P[d.k]) moved++;
    out[d.k] = v;
  }
  // a sheet tile that equals the original is wasted: nudge one control a step
  if(!moved && defs.length){
    const d = defs[Math.floor(Math.random() * defs.length)];
    const dir = P[d.k] + d.step > d.max ? -1 : P[d.k] - d.step < d.min ? 1 : Math.random() < 0.5 ? -1 : 1;
    out[d.k] = snap(d, P[d.k] + dir * d.step * Math.max(1, Math.round((d.max - d.min) / d.step * 0.04)));
  }
}

const newSeed = () => 1 + Math.floor(Math.random() * 99999);

// mode: 'seed' | 'colors' | 'nudge' | 'shake' | 'gentle'
// opts: { section (for nudge), keepColors, keepSeed (for shake) }
// 'gentle' is simple mode's shuffle: a new seed, and about half the live
// sliders of every switched-on part moved a little. Colors and the on / off
// state of every effect stay.
export function mutate(P, mode, opts = {}){
  const out = { ...P };
  if(mode === 'gentle'){
    out.seed = newSeed();
    for(const gid of VARY_SECTIONS) jitter(P, out, numericDefs(P, gid), 0.04, 0.5);
    // an amount that was on stays on
    for(const k of OFF_AT_ZERO) if(P[k] > 0 && out[k] <= 0) out[k] = P[k];
  } else if(mode === 'seed'){
    out.seed = newSeed();
  } else if(mode === 'colors'){
    const { src, print } = colorKeys(P);
    recolor(P, out, src);
    recolorPrint(P, out, print);
    // a print with nothing else to recolor still has to change
    if(!src.length && !print.length) out.seed = newSeed();
  } else if(mode === 'nudge'){
    const gid = VARY_SECTIONS.includes(opts.section) ? opts.section : 'g-source';
    jitter(P, out, numericDefs(P, gid), 0.07);
  } else if(mode === 'shake'){
    if(!opts.keepSeed) out.seed = newSeed();
    if(!opts.keepColors){
      const { src, print } = colorKeys(P);
      recolor(P, out, src);
      recolorPrint(P, out, print);
    }
    for(const gid of VARY_SECTIONS){
      jitter(P, out, numericDefs(P, gid), 0.22, 0.7);
      if(!GATES[gid](P)) continue;
      for(const d of UI[gid]){
        if(d.t !== 'select' || !FLIP_SELECTS.has(d.k) || !live(d, P)) continue;
        if(Math.random() < 0.3) out[d.k] = d.opts[Math.floor(Math.random() * d.opts.length)];
      }
    }
  }
  // the user's content always comes through unchanged
  for(const k of CONTENT_KEYS) out[k] = P[k];
  return out;
}
