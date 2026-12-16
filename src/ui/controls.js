// control-panel builder: declarative defs → DOM, plus sync & visibility
// labels/hints/options come from i18n — label key = param key, hint key = hint.<key>, opt key = opt.<key>.<value>

import { t } from '../i18n.js';
import { EXPORT_SCALES } from '../state/formats.js';
import { LAYOUT_IDS, layoutSlots, isLockup, isGrid } from '../engine/lockup.js';
import { FIG_KINDS, FIG_MODES } from '../engine/figure.js';
import { FONT_IDS } from '../engine/typesets.js';
import { RISO_SETS, risoSetOf, applyRisoSet } from '../state/palettes.js';

// dev-only controls: shown on localhost or with ?debug=1 (params still work via URL/JSON)
const DEBUG = location.hostname === 'localhost'
  || new URLSearchParams(location.search).has('debug');

// header switches for effects without an on/off param (grunge, grain) set
// their amounts to 0 and remember them here, so switching back on restores them
const memo = {};

const lockup = p => isLockup(p);
const slot = k => p => layoutSlots(p.textLayout).includes(k);
const textOff = p => !p.textOn;
const grid = p => isGrid(p);
const figSrc = p => p.srcMode === 'figure';
// the figure over another source (paint / mask / window)
const figOver = p => p.srcMode !== 'figure' && p.srcMode !== 'image' && p.figMode && p.figMode !== 'off';
const fig = p => figSrc(p) || figOver(p);
const figPaint = p => figOver(p) && p.figMode === 'paint';
const panel = p => fig(p) && (p.figKind === 'frame' || p.figKind === 'arch');
const riso = p => p.printMode === 'riso';
const cmyk = p => p.printMode !== 'riso';

export const UI = {
  'g-canvas': [
    {k:'width',  t:'number'},
    {k:'height', t:'number'},
  ],
  'g-look': [
    {k:'seed',   t:'number'},
  ],
  'g-source': [
    {k:'srcMode', t:'select', opts:['blobs','linear','streaks','glow','figure','image']},
    {k:'srcBg', t:'color', show:p=>p.srcMode!=='image'},
    {k:'blobColors', t:'range', min:1, max:5, step:1, show:p=>p.srcMode==='blobs'},
    {k:'srcC1', t:'color', show:p=>p.srcMode!=='image'},
    {k:'srcC2', t:'color', show:p=>p.srcMode!=='image' && (p.srcMode!=='blobs' || p.blobColors>=2) && (!figSrc(p) || p.figColors>=2)},
    {k:'srcC3', t:'color', show:p=>(p.srcMode==='blobs' && p.blobColors>=3) || p.srcMode==='glow' || (p.srcMode==='streaks' && p.streakCount>=2) || (figSrc(p) && p.figColors>=3)},
    {k:'srcC4', t:'color', show:p=>p.srcMode==='blobs' && p.blobColors>=4},
    {k:'srcC5', t:'color', show:p=>p.srcMode==='blobs' && p.blobColors>=5},
    {k:'gradAngle', t:'range', min:0, max:360, step:1, show:p=>p.srcMode==='linear' || p.srcMode==='streaks' || p.srcMode==='glow'},
    {k:'streakCount', t:'range', min:1, max:5, step:1, show:p=>p.srcMode==='streaks'},
    {k:'streakCurve', t:'range', min:0, max:1, step:0.01, show:p=>p.srcMode==='streaks'},
    {k:'streakWidth', t:'range', min:3, max:60, step:0.5, show:p=>p.srcMode==='streaks'},
    {k:'streakHue', t:'range', min:0, max:1, step:0.01, hint:true, show:p=>p.srcMode==='streaks'},
    {k:'streakRainbow', t:'range', min:0, max:1, step:0.01, hint:true, show:p=>p.srcMode==='streaks'},
    {k:'glowX', t:'range', min:0, max:100, step:0.5, show:p=>p.srcMode==='glow'},
    {k:'glowY', t:'range', min:0, max:100, step:0.5, show:p=>p.srcMode==='glow'},
    {k:'glowSize', t:'range', min:10, max:160, step:1, show:p=>p.srcMode==='glow'},
    {k:'glowRound', t:'range', min:0, max:1, step:0.01, hint:true, show:p=>p.srcMode==='glow'},
    {k:'glowSoft', t:'range', min:0.05, max:1.5, step:0.01, show:p=>p.srcMode==='glow'},
    {k:'glowWarp', t:'range', min:0, max:1, step:0.01, hint:true, show:p=>p.srcMode==='glow'},
    {k:'figMode', t:'select', opts:FIG_MODES, hint:true, show:p => !figSrc(p) && p.srcMode !== 'image'},
    {k:'figKind', t:'select', opts:FIG_KINDS, hint:true, show:fig},
    {k:'figBlend', t:'seg', opts:['normal','multiply','screen'], hint:true, show:figPaint},
    {k:'figInk', t:'color', show:figPaint},
    {k:'figInk2', t:'color', show:p => figPaint(p) && p.figColors >= 2 && p.figKind !== 'type' && !panel(p)},
    {k:'figBg', t:'color', hint:true, show:p => (figOver(p) && p.figMode === 'mask') || (p.textOn && p.textFill === 'texture')},
    {k:'figEdge', t:'range', min:0, max:1, step:0.01, hint:true, show:p => figOver(p) && p.figMode !== 'window'},
    {k:'figH', t:'range', min:10, max:100, step:0.5, show:panel},
    {k:'figRound', t:'range', min:0, max:30, step:0.5, show:panel},
    {k:'figColors', t:'range', min:1, max:3, step:1, show:p=>fig(p) && p.figKind!=='type' && !panel(p) && (figSrc(p) || p.figMode !== 'window')},
    {k:'figX', t:'range', min:0, max:100, step:0.5, show:fig},
    {k:'figY', t:'range', min:0, max:100, step:0.5, show:fig},
    {k:'figSize', t:'range', min:10, max:220, step:1, hint:true, show:fig},
    {k:'figCount', t:'range', min:2, max:40, step:1, hint:true, show:p=>fig(p) && ['stripes','rings'].includes(p.figKind)},
    {k:'figAngle', t:'range', min:-180, max:180, step:1, show:fig},
    {k:'figWander', t:'range', min:0, max:1, step:0.01, hint:true, show:fig},
    {k:'blobCount', t:'range', min:1, max:16, step:1, show:p=>p.srcMode==='blobs'},
    {k:'blobScale', t:'range', min:10, max:150, step:1, show:p=>p.srcMode==='blobs'},
    {k:'blobIrregular', t:'range', min:0, max:1, step:0.01, show:p=>p.srcMode==='blobs', hint:true},
    {k:'blobSoft', t:'range', min:0, max:120, step:1, show:p=>p.srcMode==='blobs', hint:true},
    {k:'srcContrast', t:'range', min:-50, max:80, step:1},
    {k:'srcBright', t:'range', min:-60, max:60, step:1},
    {k:'posterize', t:'range', min:0, max:12, step:1, hint:true},
  ],
  'g-text': [
    {k:'textOn', t:'check', head:true},
    // text layout template: the simple block, or a lockup with named lines
    {k:'textLayout', t:'select', opts:LAYOUT_IDS, hint:true, dim:textOff},
    {k:'textPlace', t:'seg', opts:['top','source','split'], hint:true, dim:textOff},
    {k:'textFill', t:'seg', opts:['solid','texture'], hint:true, dim:textOff},
    {k:'textFont', t:'select', opts:FONT_IDS, hint:true, dim:textOff},
    {k:'textTop', t:'text', show:slot('textTop'), dim:textOff},
    {k:'textTopR', t:'text', show:slot('textTopR'), dim:textOff},
    {k:'text', t:'textarea', dim:textOff, hint:true, labelBy:p => lockup(p) ? 'textMain' : 'text'},
    {k:'textSub', t:'text', show:slot('textSub'), dim:textOff},
    {k:'textBody', t:'textarea', show:slot('textBody'), dim:textOff, hint:true},
    {k:'textFoot', t:'text', show:slot('textFoot'), dim:textOff},
    {k:'textFootR', t:'text', show:slot('textFootR'), dim:textOff},
    {k:'textScale', t:'range', min:0.5, max:1.5, step:0.01, show:lockup, dim:textOff},
    {k:'textOrn', t:'check', show:lockup, dim:textOff},
    {k:'textInkAuto', t:'check', hint:true, show:lockup, dim:textOff},
    {k:'textColor', t:'color', show:p => !lockup(p) || !p.textInkAuto, dim:textOff},
    {k:'textAccentOn', t:'check', hint:true, show:lockup, dim:textOff},
    {k:'textAccent', t:'color', show:p => lockup(p) && p.textAccentOn, dim:textOff},
    {k:'textBlend', t:'seg', opts:['normal','multiply'], hint:true, show:grid, dim:textOff},
    {k:'textKnock', t:'check', hint:true, show:grid, dim:textOff},
    {k:'textBleed', t:'range', min:0, max:0.5, step:0.01, hint:true, show:grid, dim:textOff},
    {k:'textSpread', t:'range', min:0, max:1, step:0.01, hint:true, show:grid, dim:textOff},
    {k:'textGuard', t:'seg', opts:['contrast','band','off'], hint:true, show:grid, dim:textOff},
    // the simple block: size, wrapping and position by hand
    {k:'textAlign', t:'seg', opts:['left','center','right'], show:p => !lockup(p), dim:textOff},
    {k:'textSize', t:'range', min:4, max:60, step:0.5, hint:true, show:p => !lockup(p), dim:textOff},
    {k:'textWrap', t:'range', min:0, max:100, step:1, hint:true, show:p => !lockup(p), dim:textOff},
    {k:'textLine', t:'range', min:0.7, max:2, step:0.01, show:p => !lockup(p), dim:textOff},
    {k:'textTrack', t:'range', min:-0.15, max:0.5, step:0.005, show:p => !lockup(p), dim:textOff},
    {k:'textX', t:'range', min:0, max:100, step:0.5, show:p => !lockup(p), dim:textOff},
    {k:'textY', t:'range', min:0, max:100, step:0.5, show:p => !lockup(p), dim:textOff},
    {k:'textAlpha', t:'range', min:0, max:1, step:0.01, dim:textOff},
    {k:'textCursor', t:'check', dim:textOff, hint:true, show:p => DEBUG && !lockup(p)},
    // letterpress: the text pressed into the paper
    {k:'lpOn', t:'check', hint:true, dim:textOff},
    {k:'lpDepth', t:'range', min:0, max:1, step:0.01, hint:true, dim:p => !p.textOn || !p.lpOn},
    {k:'lpSqueeze', t:'range', min:0, max:1, step:0.01, hint:true, dim:p => !p.textOn || !p.lpOn},
    {k:'lpUneven', t:'range', min:0, max:1, step:0.01, hint:true, dim:p => !p.textOn || !p.lpOn},
  ],
  'g-shot': [
    {k:'shotOn', t:'check', head:true},
    {k:'shotSize', t:'range', min:10, max:100, step:1, hint:true, dim:p=>!p.shotOn},
    {k:'shotX', t:'range', min:0, max:100, step:0.5, dim:p=>!p.shotOn},
    {k:'shotY', t:'range', min:0, max:100, step:0.5, dim:p=>!p.shotOn},
    {k:'shotRadius', t:'range', min:0, max:120, step:1, dim:p=>!p.shotOn},
    {k:'shotShadow', t:'range', min:0, max:1, step:0.01, dim:p=>!p.shotOn},
    {k:'shotBorder', t:'check', dim:p=>!p.shotOn},
  ],
  'g-halftone': [
    {k:'htOn', t:'check', head:true},
    // CMYK dots, or a risograph in the user's 2–3 spot inks
    {k:'printMode', t:'seg', opts:['cmyk','riso'], hint:true, dim:p=>!p.htOn},
    {k:'risoSet', t:'select', opts:[...Object.keys(RISO_SETS), 'custom'], hint:true, show:riso, dim:p=>!p.htOn,
      virtual:{ get: p => risoSetOf(p), set: (p, v) => applyRisoSet(p, v) }},
    {k:'risoCount', t:'range', min:2, max:3, step:1, show:riso, dim:p=>!p.htOn},
    {k:'risoInk1', t:'color', show:riso, dim:p=>!p.htOn},
    {k:'risoInk2', t:'color', show:riso, dim:p=>!p.htOn},
    {k:'risoInk3', t:'color', show:p => riso(p) && p.risoCount >= 3, dim:p=>!p.htOn},
    {k:'risoDensity', t:'range', min:0.4, max:1.6, step:0.01, hint:true, show:riso, dim:p=>!p.htOn},
    {k:'risoGrain', t:'range', min:0, max:1, step:0.01, hint:true, show:riso, dim:p=>!p.htOn},
    {k:'risoMottle', t:'range', min:0, max:1, step:0.01, hint:true, show:riso, dim:p=>!p.htOn},
    {k:'risoTooth', t:'range', min:0, max:1, step:0.01, hint:true, show:riso, dim:p=>!p.htOn},
    {k:'cell', t:'range', min:2, max:30, step:0.5, show:cmyk, dim:p=>!p.htOn},
    {k:'shape', t:'select', opts:['circle','diamond','square','ellipse','line'], show:cmyk, dim:p=>!p.htOn},
    {k:'dotGain', t:'range', min:0.3, max:2.5, step:0.01, hint:true, show:cmyk, dim:p=>!p.htOn},
    {k:'dotMax', t:'range', min:0.5, max:2.2, step:0.01, show:cmyk, dim:p=>!p.htOn},
    {k:'dotMin', t:'range', min:0, max:0.3, step:0.005, show:cmyk, dim:p=>!p.htOn},
    {k:'sizeJitter', t:'range', min:0, max:1, step:0.01, hint:true, show:cmyk, dim:p=>!p.htOn},
    {k:'posJitter', t:'range', min:0, max:1, step:0.01, show:cmyk, dim:p=>!p.htOn},
    {k:'roughness', t:'range', min:0, max:1, step:0.01, hint:true, show:cmyk, dim:p=>!p.htOn},
    {k:'inkOpacity', t:'range', min:0.3, max:1, step:0.01, show:cmyk, dim:p=>!p.htOn},
    {k:'misreg', t:'range', min:0, max:20, step:0.5, hint:true, dim:p=>!p.htOn},
    // turbulence bends where the dots sample the source, so it lives here:
    // without the halftone there are no dots to bend
    {k:'turbAmt', t:'range', min:0, max:60, step:0.5, hint:true, show:cmyk, dim:p=>!p.htOn},
    {k:'turbScale', t:'range', min:5, max:200, step:1, show:cmyk, dim:p=>!p.htOn || p.turbAmt===0},
    {k:'paper', t:'color', dim:p=>!p.htOn},
    {k:'cInk', t:'color', show:cmyk, dim:p=>!p.htOn},
    {k:'mInk', t:'color', show:cmyk, dim:p=>!p.htOn},
    {k:'yInk', t:'color', show:cmyk, dim:p=>!p.htOn},
    {k:'kInk', t:'color', show:cmyk, dim:p=>!p.htOn},
  ],
  'g-glass': [
    {k:'fgOn', t:'check', head:true},
    {k:'fgPattern', t:'select', opts:['vertical','grid','pyramid','wave'], dim:p=>!p.fgOn},
    {k:'fgWidth', t:'range', min:6, max:120, step:1, dim:p=>!p.fgOn},
    {k:'fgIrregular', t:'range', min:0, max:1, step:0.01, hint:true, dim:p=>!p.fgOn},
    {k:'fgRefract', t:'range', min:0, max:250, step:1, hint:true, dim:p=>!p.fgOn},
    {k:'fgShade', t:'range', min:0, max:1, step:0.01, dim:p=>!p.fgOn},
    {k:'fgDispersion', t:'range', min:0, max:1, step:0.01, hint:true, dim:p=>!p.fgOn},
    {k:'fgFrost', t:'range', min:0, max:30, step:0.5, hint:true, dim:p=>!p.fgOn},
    {k:'fgFade', t:'range', min:0, max:1, step:0.01, hint:true, dim:p=>!p.fgOn},
  ],
  'g-grunge': [
    {k:'grungeOn', t:'check', head:true, virtual:{
      get: p => p.fleck > 0 || p.dust > 0,
      set: (p, on) => {
        if(!on){ memo.fleck = p.fleck; memo.dust = p.dust; p.fleck = 0; p.dust = 0; return; }
        const had = (memo.fleck || 0) + (memo.dust || 0) > 0;
        p.fleck = had ? memo.fleck : 0.3; p.dust = had ? memo.dust : 0.25;
      },
    }},
    {k:'fleck', t:'range', min:0, max:1, step:0.01, hint:true},
    {k:'dust', t:'range', min:0, max:1, step:0.01, hint:true},
  ],
  'g-grain': [
    {k:'grainOn', t:'check', head:true, virtual:{
      get: p => p.grainAmt > 0,
      set: (p, on) => {
        if(!on){ memo.grainAmt = p.grainAmt; p.grainAmt = 0; return; }
        p.grainAmt = memo.grainAmt > 0 ? memo.grainAmt : 0.2;
      },
    }},
    {k:'grainAmt', t:'range', min:0, max:1, step:0.005},
    {k:'grainSize', t:'range', min:1, max:6, step:1, dim:p=>p.grainAmt===0},
    {k:'grainChroma', t:'range', min:0, max:1, step:0.01, hint:true, dim:p=>p.grainAmt===0},
    {k:'grainMid', t:'range', min:0, max:1, step:0.01, hint:true, dim:p=>p.grainAmt===0},
  ],
};

export const CHANNELS = [
  {id:'c', name:'C'}, {id:'m', name:'M'}, {id:'y', name:'Y'}, {id:'k', name:'K'},
];

const NUM_BOUNDS = {};
for(const defs of Object.values(UI)){
  for(const d of defs){
    if(d.min != null && d.max != null) NUM_BOUNDS[d.k] = { min: d.min, max: d.max };
  }
}

export function clampParam(k, v){
  if(!Number.isFinite(v)) return null;
  if(k === 'width' || k === 'height') return Math.min(8192, Math.max(1, Math.round(v)));
  if(k === 'exportScale') return EXPORT_SCALES.includes(v) ? v : 1;
  const b = NUM_BOUNDS[k];
  if(b) return Math.min(b.max, Math.max(b.min, v));
  return v;
}

const inputs = {};
const visRules = [];
const dimRules = []; // {fn, els} — dim + disable inputs when fn(P) is true
const labeled = []; // {def, lab, hintEl, inp, rst}
const heads = [];   // {def, inp, sw, det} — on/off switches in section headers
const groupOfKey = {};

// which section (group id) a param belongs to, e.g. 'cell' -> 'g-halftone'
export function groupOf(k){ return groupOfKey[k] || null; }

// a range input's filled share, for themes that draw a value fill on the track
function setFill(inp){
  const lo = +inp.min, hi = +inp.max;
  inp.style.setProperty('--p', (hi > lo ? (inp.value - lo) / (hi - lo) * 100 : 0) + '%');
}

function headOn(def, P){ return def.virtual ? def.virtual.get(P) : !!P[def.k]; }

function readInput(d, inp){
  if(d.t === 'check') return inp.checked;
  if(d.t === 'select' || d.t === 'color' || d.t === 'textarea' || d.t === 'text') return inp.value;
  return +inp.value;
}
function fmt(v){
  return (typeof v === 'number' && !Number.isInteger(v)) ? v.toFixed(2).replace(/\.?0+$/,'') : String(v);
}

let lastP = null;
const labelKey = (def, P) => def.labelBy && P ? def.labelBy(P) : def.k;

export function updateVisibility(P){
  lastP = P;
  for(const it of labeled){
    if(it.def.labelBy) it.lab.textContent = t(labelKey(it.def, P));
  }
  for(const h of heads){
    const on = headOn(h.def, P);
    h.inp.checked = on;
    h.det.classList.toggle('fx-off', !on);
  }
  for(const r of visRules){
    const on = r.fn(P);
    for(const el of r.els) el.style.display = on ? '' : 'none';
  }
  for(const r of dimRules){
    const dim = r.fn(P);
    for(const el of r.els){
      el.classList.toggle('dim', dim);
      for(const i of el.querySelectorAll('input, select, textarea, .seg button, .rst')) i.disabled = dim;
    }
  }
}

// keys: only sync these (e.g. while dragging on the canvas); default all
export function syncUI(P, keys){
  for(const k of keys || Object.keys(inputs)){
    const o = inputs[k];
    if(o) setInputValue(o, o.def.virtual ? o.def.virtual.get(P) : P[k]);
  }
}

// segmented control: one button per option, the current one marked .on
export function setSeg(box, v){
  for(const b of box.children) b.classList.toggle('on', b.dataset.v === String(v));
}

// re-apply current language to all generated labels/hints/options
export function relabelControls(){
  for(const h of heads){
    h.inp.setAttribute('aria-label', t(h.def.k));
    h.sw.title = t(h.def.k);
  }
  for(const it of labeled){
    it.lab.textContent = t(labelKey(it.def, lastP));
    if(it.hintEl) it.hintEl.textContent = t('hint.' + it.def.k);
    if(it.rst) it.rst.title = t('title.rstOne');
    if(it.def.t === 'select'){
      for(const o of it.inp.options) o.textContent = t(`opt.${it.def.k}.${o.value}`);
    }
    if(it.def.t === 'seg'){
      for(const b of it.inp.children) b.textContent = t(`opt.${it.def.k}.${b.dataset.v}`);
    }
  }
}

// mark rows whose value differs from the baseline (current preset + defaults)
export function updateDirty(P, baseline){
  for(const it of labeled){
    if(!it.rst) continue;
    it.rst.style.visibility = P[it.def.k] !== baseline[it.def.k] ? 'visible' : 'hidden';
  }
}

function setInputValue(o, v){
  if(o.def.t === 'seg'){ setSeg(o.inp, v); return; }
  if(o.def.t === 'check') o.inp.checked = !!v;
  else o.inp.value = v;
  if(o.def.t === 'range') setFill(o.inp);
  if(o.val) o.val.textContent = fmt(v);
}

// getP: () => current params object   onChange: (key) => void
// getBaseline: () => reference values for per-param reset (preset + defaults)
export function buildControls(getP, onChange, getBaseline){
  for(const [gid, defs] of Object.entries(UI)){
    const grp = document.getElementById(gid);
    for(const d of defs){
      groupOfKey[d.k] = gid;
      if(d.head){
        // on/off switch inside <summary>: a closed <details> does not paint its
        // other children, so the switch must live in the summary to stay visible.
        // The checkbox is the click's activation target, so the summary does not fold.
        const det = grp.closest('details');
        const sw = document.createElement('label');
        sw.className = 'hsw';
        const inp = document.createElement('input');
        inp.type = 'checkbox'; inp.setAttribute('role', 'switch');
        const knob = document.createElement('span');
        knob.className = 'hsw-track'; knob.setAttribute('aria-hidden', 'true');
        sw.append(inp, knob);
        det.classList.add('has-sw');
        det.querySelector('summary').appendChild(sw);
        inputs[d.k] = { inp, def: d };
        heads.push({ def: d, inp, sw, det });
        inp.addEventListener('change', () => {
          const P = getP();
          if(d.virtual){ d.virtual.set(P, inp.checked); syncUI(P); }
          else P[d.k] = inp.checked;
          if(inp.checked) det.open = true;
          onChange(d.k);
        });
        continue;
      }
      const row = document.createElement('div');
      row.className = 'row';
      row.dataset.k = d.k;
      const lab = document.createElement('label');
      lab.textContent = t(d.k);
      row.appendChild(lab);
      let inp, val;
      if(d.t === 'range'){
        inp = document.createElement('input');
        inp.type = 'range'; inp.min = d.min; inp.max = d.max; inp.step = d.step;
        val = document.createElement('span'); val.className = 'val';
        row.appendChild(inp); row.appendChild(val);
        // click the readout to type an exact value; looks like plain text until then
        val.addEventListener('click', () => {
          if(row.classList.contains('dim')) return;
          const P = getP();
          const ed = document.createElement('input');
          ed.type = 'number'; ed.className = 'valedit';
          ed.min = d.min; ed.max = d.max; ed.step = d.step;
          ed.value = P[d.k];
          val.replaceWith(ed);
          ed.focus(); ed.select();
          const commit = () => {
            let v = +ed.value;
            if(!Number.isFinite(v)) v = P[d.k];
            v = Math.max(d.min, Math.min(d.max, v));
            P[d.k] = v;
            inp.value = v;
            setFill(inp);
            val.textContent = fmt(v);
            ed.replaceWith(val);
            onChange(d.k);
          };
          ed.addEventListener('blur', commit);
          ed.addEventListener('keydown', e => {
            if(e.key === 'Enter') ed.blur();
            else if(e.key === 'Escape'){
              ed.removeEventListener('blur', commit);
              ed.replaceWith(val);
            }
          });
        });
      } else if(d.t === 'number'){
        inp = document.createElement('input'); inp.type = 'number';
        row.appendChild(inp);
      } else if(d.t === 'color'){
        inp = document.createElement('input'); inp.type = 'color';
        row.appendChild(inp);
      } else if(d.t === 'check'){
        inp = document.createElement('input'); inp.type = 'checkbox';
        row.appendChild(inp);
      } else if(d.t === 'textarea'){
        inp = document.createElement('textarea'); inp.rows = d.k === 'textBody' ? 3 : 2;
        row.appendChild(inp);
      } else if(d.t === 'text'){
        inp = document.createElement('input'); inp.type = 'text';
        row.appendChild(inp);
      } else if(d.t === 'seg'){
        inp = document.createElement('div');
        inp.className = 'seg';
        inp.setAttribute('role', 'radiogroup');
        for(const v of d.opts){
          const b = document.createElement('button');
          b.type = 'button'; b.dataset.v = v;
          b.textContent = t(`opt.${d.k}.${v}`);
          b.addEventListener('click', () => {
            const P = getP();
            if(P[d.k] === v) return;
            P[d.k] = v;
            setSeg(inp, v);
            onChange(d.k);
          });
          inp.appendChild(b);
        }
        row.appendChild(inp);
      } else if(d.t === 'select'){
        inp = document.createElement('select');
        for(const v of d.opts){
          const o = document.createElement('option');
          o.value = v; o.textContent = t(`opt.${d.k}.${v}`);
          inp.appendChild(o);
        }
        row.appendChild(inp);
      }
      inputs[d.k] = { inp, val, def: d };
      const rst = document.createElement('button');
      rst.type = 'button'; rst.className = 'rst'; rst.textContent = '↺';
      rst.title = t('title.rstOne'); rst.style.visibility = 'hidden';
      if(d.virtual) rst.hidden = true;
      rst.addEventListener('click', () => {
        const P = getP();
        P[d.k] = getBaseline()[d.k];
        setInputValue(inputs[d.k], P[d.k]);
        onChange(d.k);
      });
      row.appendChild(rst);
      grp.appendChild(row);
      let hintEl = null;
      if(d.hint){
        hintEl = document.createElement('div'); hintEl.className = 'hint';
        hintEl.textContent = t('hint.' + d.k);
        grp.appendChild(hintEl);
      }
      labeled.push({ def: d, lab, hintEl, inp, rst });
      if(d.show) visRules.push({ fn: d.show, els: hintEl ? [row, hintEl] : [row] });
      if(d.dim) dimRules.push({ fn: d.dim, els: hintEl ? [row, hintEl] : [row] });
      if(d.t !== 'seg') inp.addEventListener('input', () => {
        const P = getP();
        let v = readInput(d, inp);
        if(d.t === 'number'){
          // field cleared or mid-edit: keep the last good value until there is a usable number
          if(inp.value === '' || !Number.isFinite(v)) return;
          if(d.k === 'width' || d.k === 'height') v = Math.min(8192, Math.max(1, Math.round(v)));
        }
        if(d.virtual){ d.virtual.set(P, v); syncUI(P); onChange(d.k); return; }
        P[d.k] = v;
        if(val) val.textContent = fmt(P[d.k]);
        if(d.t === 'range') setFill(inp);
        onChange(d.k);
      });
      // leaving a number field empty/out of range snaps it back to the value in use
      if(d.t === 'number') inp.addEventListener('change', () => { inp.value = getP()[d.k]; });
    }
  }
  // channel rows (enable / angle / offset X / offset Y)
  const chBox = document.getElementById('channels');
  for(const ch of CHANNELS){
    const row = document.createElement('div');
    row.className = 'chrow';
    const en = document.createElement('input'); en.type = 'checkbox';
    const tag = document.createElement('span'); tag.className = 'tag ch-' + ch.id; tag.textContent = ch.name;
    const ang = document.createElement('input'); ang.type = 'number'; ang.step = 1;
    const ox = document.createElement('input'); ox.type = 'number'; ox.step = 0.5;
    const oy = document.createElement('input'); oy.type = 'number'; oy.step = 0.5;
    row.append(en, tag, ang, ox, oy);
    chBox.appendChild(row);
    const bind = (inp, key, kind) => {
      inputs[key] = { inp, def: { t: kind } };
      inp.addEventListener('input', () => {
        const P = getP();
        P[key] = kind === 'check' ? inp.checked : (+inp.value || 0);
        onChange(key);
      });
    };
    bind(en, ch.id + 'On', 'check');
    bind(ang, ch.id + 'Ang', 'number');
    bind(ox, ch.id + 'OffX', 'number');
    bind(oy, ch.id + 'OffY', 'number');
  }
  // whole channel block (hint + grid) follows the halftone master toggle,
  // and is CMYK only
  dimRules.push({ fn: p => !p.htOn, els: [chBox.closest('.grp')] });
  visRules.push({ fn: cmyk, els: [chBox.closest('.grp')] });
}
