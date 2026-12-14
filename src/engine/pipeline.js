// full render pipeline:
//   source → CMYK separation/screening or risograph → fractal glass → speckle
//   → grain → (letterpress impression of text printed into the texture)
//   → screenshot → text on top (when placed on top; letterpressed if asked)
//
// The preview keeps a cache set between frames so only the stages whose
// params changed are recomputed. Exports and thumbnails render at
// k × the design size (scale.js) with their own throwaway cache set, so they
// neither disturb the preview's caches nor keep big buffers alive.

import { hash3 } from './random.js';
import { renderSource, sourceKey, sourceLum, getFontGen } from './source.js';
import { getChannelLayer, chMargin } from './halftone.js';
import { applyGrain, drawSpeckles } from './grain.js';
import { applyFractalGlass } from './glass.js';
import { drawOverlays } from './overlay.js';
import { scaleParams } from './scale.js';
import { renderRiso, risoKey, clearRiso } from './riso.js';
import { drawText, textBox } from './text.js';
import { isLockup, layoutLockup, lockupInk } from './lockup.js';
import { buildLetterpress, freeLetterpress } from './letterpress.js';

// transient: a one-off render — reuse one channel canvas, free each stage after use
export function createCache(transient = false){
  return {
    transient,
    w: 0, h: 0,
    srcCv: document.createElement('canvas'),
    src: { key: '', data: null },
    base: { key: '', cv: null },     // source + halftone composite
    glass: { key: '', cv: null },    // base + fractal glass
    fx: { key: '', cv: null },       // + speckles + grain (overlays go on top of this)
    ch: {}, turb: { key: '' }, grain: { key: '', n: null },
    riso: null,                      // riso lookup table + noise grids
    lp: { key: '', L: null },        // letterpress layers of the text
  };
}
const preview = createCache();

function clearChannels(C){
  for(const e of Object.values(C.ch)){
    if(e && e.cv) e.cv.width = e.cv.height = 0;
  }
  C.ch = {};
  C.turb = { key: '' };
}
function clearGlass(C){
  if(C.glass.cv){ C.glass.cv.width = C.glass.cv.height = 0; C.glass.cv = null; }
  C.glass.key = '';
}
function clearGrain(C){
  C.grain.n = null;
  C.grain.key = '';
}

function getSource(P, C){
  const key = sourceKey(P);
  if(key !== C.src.key){
    C.srcCv._lum = null;
    const data = renderSource(P, C.srcCv, P.htOn);
    C.src.data = P.htOn ? data : null;
    C.src.key = key;
    // brightness before any text was drawn in (set by renderSource when it needed it)
    C.src.lum = C.srcCv._lum;
  }
  return C.src;
}

// the automatic text ink follows the source's mean brightness
const needsLum = P => P.textOn && P.textInkAuto && isLockup(P);
function srcLum(P, C){
  if(!needsLum(P)) return undefined;
  if(C.src.lum == null && C.srcCv.width) C.src.lum = sourceLum(C.srcCv);
  return C.src.lum == null ? 0.5 : C.src.lum;
}

// stage 1: source + halftone composite, re-rendered only when its params change
function getBase(P, C, w, h){
  const src = getSource(P, C);
  const riso = P.htOn && P.printMode === 'riso';
  const key = !P.htOn
    ? 'plain‖' + src.key + '‖' + w + ',' + h
    : riso ? 'riso‖' + src.key + '‖' + w + ',' + h + ',' + risoKey(P)
    : src.key + '‖' + [w, h, P._k, P.seed, P.paper, P.inkOpacity, P.misreg,
        P.cell, P.shape, P.dotGain, P.dotMax, P.dotMin,
        P.sizeJitter, P.posJitter, P.roughness, P.turbAmt, P.turbScale,
        P.cOn, P.cAng, P.cOffX, P.cOffY, P.cInk,
        P.mOn, P.mAng, P.mOffX, P.mOffY, P.mInk,
        P.yOn, P.yAng, P.yOffX, P.yOffY, P.yInk,
        P.kOn, P.kAng, P.kOffX, P.kOffY, P.kInk].join(',');
  const B = C.base;
  if(key === B.key) return B;

  const cv = B.cv || document.createElement('canvas');
  const resized = cv.width !== w || cv.height !== h;
  if(resized){ cv.width = w; cv.height = h; }
  const ctx = cv.getContext('2d');

  if(!P.htOn){
    if(!resized) ctx.clearRect(0, 0, w, h);
    ctx.drawImage(C.srcCv, 0, 0);
  } else if(riso){
    if(!src.data){
      src.data = C.srcCv.getContext('2d').getImageData(0, 0, w, h).data;
    }
    if(!C.transient) clearChannels(C);
    renderRiso(P, src.data, w, h, ctx, C);
  } else {
    if(!src.data){
      src.data = C.srcCv.getContext('2d').getImageData(0, 0, w, h).data;
    }
    ctx.fillStyle = P.paper;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = P.inkOpacity;

    const M = chMargin(P);
    const chans = [
      {i:0, on:P.cOn, ang:P.cAng, ox:P.cOffX, oy:P.cOffY, ink:P.cInk, sid:101},
      {i:1, on:P.mOn, ang:P.mAng, ox:P.mOffX, oy:P.mOffY, ink:P.mInk, sid:211},
      {i:2, on:P.yOn, ang:P.yAng, ox:P.yOffX, oy:P.yOffY, ink:P.yInk, sid:307},
      {i:3, on:P.kOn, ang:P.kAng, ox:P.kOffX, oy:P.kOffY, ink:P.kInk, sid:401},
    ];
    for(const ch of chans){
      if(!ch.on){
        if(!C.transient){
          const old = C.ch[ch.sid];
          if(old && old.cv){ old.cv.width = old.cv.height = 0; delete C.ch[ch.sid]; }
        }
        continue;
      }
      const layer = getChannelLayer(P, ch, src.key, src.data, w, h, C);
      const mrx = (hash3(ch.sid, 1, P.seed) - 0.5) * 2 * P.misreg;
      const mry = (hash3(ch.sid, 2, P.seed) - 0.5) * 2 * P.misreg;
      ctx.drawImage(layer, ch.ox + mrx - M, ch.oy + mry - M);
    }
    if(!C.transient && P.turbAmt === 0) C.turb = { key: '' };
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  Object.assign(B, { key, cv });
  if(C.transient){
    // the source pixels and channel layers are not needed again
    srcLum(P, C);
    C.src.data = null; C.srcCv.width = C.srcCv.height = 0; clearChannels(C); clearRiso(C);
  }
  return B;
}

function glassKey(P, base){
  return base.key + '‖' + [P._k, P.seed, P.fgPattern, P.fgWidth, P.fgIrregular, P.fgFrost,
    P.fgRefract, P.fgShade, P.fgDispersion, P.fgFade].join(',');
}

// stage 2: fractal glass over the base, re-applied only when glass params change
function getGlass(P, base, C, w, h){
  const key = glassKey(P, base);
  const G = C.glass;
  if(key === G.key) return G;
  if(C.transient){
    // one-off: refract the base canvas in place
    applyFractalGlass(P, base.cv.getContext('2d'), w, h);
    Object.assign(G, { key, cv: base.cv });
    return G;
  }
  const cv = G.cv || document.createElement('canvas');
  const resized = cv.width !== w || cv.height !== h;
  if(resized){ cv.width = w; cv.height = h; }
  const ctx = cv.getContext('2d');
  if(!resized) ctx.clearRect(0, 0, w, h);
  ctx.drawImage(base.cv, 0, 0);
  applyFractalGlass(P, ctx, w, h);
  Object.assign(G, { key, cv });
  return G;
}

function fxKey(P, stage){
  return stage.key + '‖' + [P._k, P.seed, P.fleck, P.dust, P.paper, P.kInk, P.cInk, P.mInk, P.yInk,
    P.grainAmt, P.grainSize, P.grainChroma, P.grainMid,
    P.htOn && P.printMode === 'riso' ? 'riso' + risoKey(P) : ''].join(',');
}

/* ---- letterpress layers of the text (lpOn), cached on the text alone ---- */
function textKey(P, lum){
  const t = [];
  for(const k of Object.keys(P)) if(k.startsWith('text')) t.push(P[k]);
  return t.join('\u0001') + '|' + [P.width, P.height, P._k, lum, getFontGen()].join(',');
}
function lpBox(P, w, h, lum){
  if(isLockup(P)){
    const c = document.createElement('canvas').getContext('2d');
    return layoutLockup(c, P, w, h, lum).box;
  }
  const b = textBox(P);
  return b && { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h };
}
function getLetterpress(P, C, w, h, lum){
  const on = P.lpOn && P.textOn && (isLockup(P) || P.text);
  const E = C.lp;
  if(!on){ if(E.L){ freeLetterpress(E.L); E.L = null; E.key = ''; } return null; }
  const mode = P.textPlace === 'top' ? 'top' : 'source';
  const key = textKey(P, lum) + '|' + [mode, P.seed, P.lpDepth, P.lpSqueeze, P.lpUneven,
    mode === 'source' ? (P.htOn ? P.paper : P.srcBg) : ''].join(',');
  if(E.key === key) return E.L;
  if(E.L) freeLetterpress(E.L);
  const ink = isLockup(P) ? lockupInk(P, lum).ink : P.textColor;
  const L = buildLetterpress(P, w, h, lpBox(P, w, h, lum), c => drawText(P, c, w, h, lum), ink,
    P.htOn ? P.paper : P.srcBg, mode);
  if(!C.transient){ E.key = key; E.L = L; }
  return L;
}
function overlayExtras(P, C, w, h){
  const lum = srcLum(P, C);
  const lp = getLetterpress(P, C, w, h, lum);
  const top = P.textPlace === 'top';
  return { lum, lpUnder: lp && !top ? lp : null, lpTop: lp && top ? lp : null, lp };
}

function finishFx(P, ctx, C, w, h){
  drawSpeckles(P, ctx, w, h);
  if(P.grainAmt > 0) applyGrain(P, ctx, w, h, C);
}

// stage 3 (preview only): speckles + grain, cached so dragging an overlay
// (screenshot, text on top) only re-composites
function getFx(P, stage, C, w, h){
  const key = fxKey(P, stage);
  const F = C.fx;
  if(key === F.key) return F;
  const cv = F.cv || document.createElement('canvas');
  const resized = cv.width !== w || cv.height !== h;
  if(resized){ cv.width = w; cv.height = h; }
  const ctx = cv.getContext('2d');
  if(!resized) ctx.clearRect(0, 0, w, h);
  ctx.drawImage(stage.cv, 0, 0);
  finishFx(P, ctx, C, w, h);
  Object.assign(F, { key, cv });
  return F;
}

// preview at design size into the on-screen canvas
export function render(P0, view){
  const P = scaleParams(P0, 1);
  const w = P.width, h = P.height;
  if(preview.w !== w || preview.h !== h){
    clearChannels(preview);
    preview.src.data = null;
    clearGlass(preview);
    clearGrain(preview);
    preview.w = w; preview.h = h;
  }
  if(!P.htOn){ clearChannels(preview); preview.src.data = null; }
  if(!(P.htOn && P.printMode === 'riso')) clearRiso(preview);
  if(!P.fgOn) clearGlass(preview);
  if(!(P.grainAmt > 0)) clearGrain(preview);

  const resized = view.width !== w || view.height !== h;
  if(resized){ view.width = w; view.height = h; }
  const ctx = view.getContext('2d');

  const base = getBase(P, preview, w, h);
  const stage = P.fgOn ? getGlass(P, base, preview, w, h) : base;
  const fx = getFx(P, stage, preview, w, h);
  if(!resized) ctx.clearRect(0, 0, w, h);
  ctx.drawImage(fx.cv, 0, 0);
  drawOverlays(P, ctx, w, h, preview, overlayExtras(P, preview, w, h));
}

// the same picture at k × the design size, as stages so callers can yield
function* stagesAt(P0, k, out){
  const P = scaleParams(P0, k);
  const w = P.width, h = P.height;
  const C = createCache(true);
  yield 'source';
  getSource(P, C);
  yield 'halftone';
  const base = getBase(P, C, w, h);
  if(P.fgOn){
    yield 'glass';
    getGlass(P, base, C, w, h);
  }
  yield 'grain';
  const resized = out.width !== w || out.height !== h;
  if(resized){ out.width = w; out.height = h; }
  const ctx = out.getContext('2d');
  if(!resized) ctx.clearRect(0, 0, w, h);
  ctx.drawImage(base.cv, 0, 0);
  base.cv.width = base.cv.height = 0;
  finishFx(P, ctx, C, w, h);
  const ex = overlayExtras(P, C, w, h);
  drawOverlays(P, ctx, w, h, C, ex);
  freeLetterpress(ex.lp);
  return out;
}

// synchronous: thumbnails (k < 1) and small exports. Returns the canvas.
export function renderAt(P, k, out = document.createElement('canvas')){
  const it = stagesAt(P, k, out);
  while(!it.next().done);
  return out;
}

// asynchronous: big exports. onStage(name) is awaited between stages so the
// page can paint a busy label; the work itself still runs on the main thread.
export async function renderExport(P, k, onStage){
  const out = document.createElement('canvas');
  const it = stagesAt(P, k, out);
  for(let r = it.next(); !r.done; r = it.next()){
    if(onStage) await onStage(r.value);
  }
  return out;
}
