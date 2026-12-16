// figure source: one strong flat shape on a flat ground, drawn as vector
// paths so its edges stay sharp at every export size (poster study, 2026-12).
// The reference posters (Tokyo 1964, Expo 70, the 1970s Swiss and Japanese
// posters) put a few inks at full strength into big flat fields with one
// figure the type can sit against, cross or be cut out of; the blob gradient
// has no edges for the type to work with. Kinds:
//   disc    one big disc; a second, smaller one in colour 2 when figColors ≥ 2
//   stripes bars across the canvas, thick to thin, cycling the colours
//   rings   concentric rings around a centre
//   type    the main text itself, huge and cropped by the edges
//   frame   a rectangle panel (figSize % of the width, or of 0.8 × the height
//           on a wide canvas, × figH % of the height,
//           corners figRound % of the shorter side): a window onto a texture
//   arch    the same panel with a round top (a greenhouse or chapel window)
// Every length is a share of the canvas's shorter side (or of its width), so
// ×2 and ×3 exports are the same picture. The seed moves the figure a little
// (figWander: how much), so Shuffle gives nearby compositions.

import { mulberry32, vnoise } from './random.js';
import { typeset, roleFont } from './typesets.js';
import { adaptiveMetrics } from './lockup.js';

// No rays from a centre (sunburst): with a disc in the middle it reads as the
// Rising Sun flag, which is offensive to a Korean audience (removed 2026-12-15)
export const FIG_KINDS = ['disc', 'stripes', 'rings', 'type', 'frame', 'arch'];

// How the figure meets an original texture when the source is not the flat
// 'figure' ground (texture-first looks, 2026-12-15):
//   paint   the figure is drawn into the source over the blobs / glow /
//           streaks, so the print stage screens it and the glass bends it
//   mask    the finished texture shows only inside the figure, on a flat
//           ground (figBg); the grain then lies over both
//   window  the glass refracts only inside the figure, the rest stays clear
export const FIG_MODES = ['off', 'paint', 'mask', 'window'];
export const figActive = P => P.srcMode !== 'figure' && P.srcMode !== 'image' && !!P.figMode && P.figMode !== 'off';

function figColors(P){
  return [P.srcC1, P.srcC2, P.srcC3].slice(0, Math.max(1, Math.min(3, P.figColors | 0 || 1)));
}

// where the figure sits after the seed has nudged it
export function figPlace(P, w, h){
  const S = Math.min(w, h);
  const rng = mulberry32(P.seed * 7907 + 5);
  const wd = Math.max(0, Math.min(1, P.figWander));
  const dx = (rng() - 0.5) * 0.36 * S * wd, dy = (rng() - 0.5) * 0.36 * S * wd;
  const da = (rng() - 0.5) * 30 * wd;
  const ds = 1 + (rng() - 0.5) * 0.3 * wd;
  return { S, rng, cx: P.figX / 100 * w + dx, cy: P.figY / 100 * h + dy,
    ang: (P.figAngle + da) * Math.PI / 180, ds };
}

// opts.ground: fill the ground first (the flat 'figure' source);
// opts.cols: the inks (default srcC1..srcC3)
export function renderFigure(P, ctx, w, h, opts = {}){
  if(opts.ground !== false){
    ctx.fillStyle = P.srcBg;
    ctx.fillRect(0, 0, w, h);
  }
  const { S, rng, cx, cy, ang, ds } = figPlace(P, w, h);
  const cols = opts.cols || figColors(P);
  const n = Math.max(1, Math.round(P.figCount));
  const size = P.figSize / 100 * S * ds;
  ctx.save();
  switch(P.figKind){
    case 'stripes': {
      // bars across the canvas, from thick to thin (1970s speed bars); the
      // stack is figSize × the shorter side tall, centred on (cx, cy)
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      const L = Math.hypot(w, h) * 1.5;
      const r = 0.78;                                   // each bar 0.78 × the one before
      let sum = 0;
      for(let i = 0; i < n; i++) sum += Math.pow(r, i) * 2;
      const unit = size / Math.max(1e-6, sum - 1);      // bar + gap, minus the last gap
      let y = -size / 2;
      for(let i = 0; i < n; i++){
        const t = unit * Math.pow(r, i);
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(-L, y, 2 * L, t);
        y += t * 2;
      }
      break;
    }
    case 'rings': {
      // concentric rings, outer radius figSize/2 × S, equal steps
      const R = size / 2, k = Math.max(1, n);
      for(let i = 0; i < k; i++){
        const r0 = R * (1 - i / k), r1 = R * (1 - (i + 0.5) / k);
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath();
        ctx.arc(cx, cy, r0, 0, Math.PI * 2);
        ctx.arc(cx, cy, Math.max(0, r1), 0, Math.PI * 2, true);
        ctx.fill('evenodd');
      }
      break;
    }
    case 'type': {
      // the main text, its widest line figSize % of the canvas width, rotated
      // by figAngle; the edges crop it
      const r = typeset(P.textFont).title;
      const lines = String(P.text || '').split('\n').map(s => s.trim()).filter(Boolean);
      if(!lines.length) break;
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.font = roleFont({ ...r, style: 'normal' }, 100);
      if('letterSpacing' in ctx) ctx.letterSpacing = `${r.tr * 100}px`;
      const wmax = Math.max(...lines.map(s => ctx.measureText(r.up ? s.toUpperCase() : s).width));
      const px = 100 * (P.figSize / 100 * w * ds) / Math.max(1, wmax);
      ctx.font = roleFont({ ...r, style: 'normal' }, px);
      if('letterSpacing' in ctx) ctx.letterSpacing = `${r.tr * px}px`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lh = px * (r.lh || 1);
      lines.forEach((s, i) => {
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillText(r.up ? s.toUpperCase() : s, 0, (i - (lines.length - 1) / 2) * lh);
      });
      break;
    }
    case 'frame':
    case 'arch': {
      // a panel: figSize % of the width, figH % of the height, rounded
      // corners; the arch's top is a half circle as wide as the panel
      // (the width is measured against the canvas width, but on a wide
      // canvas against 0.8 × its height, so a banner keeps the panel's shape)
      let fw, fh, x, y;
      if(P.figKind === 'arch' && P.textLayout === 'adaptive'){
        ({ x, y, fw, fh } = adaptiveMetrics(w, h, P).arch);
      } else {
        fw = P.figSize / 100 * Math.min(w, 0.8 * h);
        fh = (P.figH || 60) / 100 * h;
        x = cx - fw / 2;
        y = cy - fh / 2;
      }
      let r = Math.max(0, Math.min(fw / 2, fh / 2, (P.figRound || 0) / 100 * S));
      ctx.fillStyle = cols[0];
      ctx.beginPath();
      if(P.figKind === 'arch'){
        // the arch's top is a half circle as wide as the panel; a panel too
        // short for that (fh < fw / 2) gets a half ellipse of height R = fh
        // instead, and the bottom corners are kept below the top
        const R = Math.min(fw / 2, fh);
        r = Math.min(r, fh - R);
        ctx.moveTo(x, y + fh - r);
        ctx.lineTo(x, y + R);
        if(R < fw / 2) ctx.ellipse(x + fw / 2, y + R, fw / 2, R, 0, Math.PI, 0);
        else ctx.arc(x + fw / 2, y + R, fw / 2, Math.PI, 0);
        ctx.lineTo(x + fw, y + fh - r);
        if(r > 0){ ctx.arcTo(x + fw, y + fh, x + fw - r, y + fh, r); ctx.lineTo(x + r, y + fh); ctx.arcTo(x, y + fh, x, y + fh - r, r); }
        else { ctx.lineTo(x + fw, y + fh); ctx.lineTo(x, y + fh); }
        ctx.closePath();
      } else if(r > 0 && ctx.roundRect) ctx.roundRect(x, y, fw, fh, r);
      else ctx.rect(x, y, fw, fh);
      ctx.fill();
      break;
    }
    default: {
      // disc, and a second smaller one that overlaps it (an eclipse; with a
      // multiply print the overlap becomes a third colour)
      ctx.fillStyle = cols[0];
      ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, Math.PI * 2); ctx.fill();
      if(P.figColors >= 2){
        const a = ang + rng() * 0.6, d = size * 0.42;
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = cols[1];
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, size * 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }
  ctx.restore();
}

// the figure as an alpha mask (white on transparent) on a w × h canvas, its
// edge roughened like ink on paper when figEdge > 0. Every length is a share
// of the canvas, and the edge noise is laid on design pixels (x / k), so the
// mask at ×3 is the ×1 mask with more pixels.
export function figureMask(P, w, h, out = document.createElement('canvas')){
  if(out.width !== w || out.height !== h){ out.width = w; out.height = h; }
  const c = out.getContext('2d');
  c.clearRect(0, 0, w, h);
  renderFigure(P, c, w, h, { ground: false, cols: ['#ffffff', '#ffffff', '#ffffff'] });
  if(P.figEdge > 0) inkEdge(out, P.figEdge, P.seed | 0, P._k || 1);
  return out;
}

// the figure in its inks on a transparent layer (paint mode)
export function figureLayer(P, w, h){
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const c = out.getContext('2d');
  const n = Math.max(1, Math.min(2, P.figColors | 0 || 1));
  renderFigure(P, c, w, h, { ground: false, cols: [P.figInk, P.figInk2, P.figInk].slice(0, n) });
  if(P.figEdge > 0) inkEdge(out, P.figEdge, P.seed | 0, P._k || 1);
  return out;
}

// ink edge: soften the alpha a little and cut it again at a noisy threshold,
// so a sharp vector edge swells and wanders like screen-printed ink. Same
// recipe as the grid templates' ink spread (lockup.js); amt 0..1.
export function inkEdge(cv, amt, seed, k){
  const w = cv.width, h = cv.height, S = Math.min(w, h);
  const soft = document.createElement('canvas'); soft.width = w; soft.height = h;
  const sc = soft.getContext('2d', { willReadFrequently: true });
  sc.filter = `blur(${(0.0008 + 0.0016 * amt) * S}px)`;
  sc.drawImage(cv, 0, 0);
  sc.filter = 'none';
  const id = sc.getImageData(0, 0, w, h), d = id.data;
  const rough = 0.3 * amt, s = seed + 919;
  for(let y = 0, i = 0; y < h; y++){
    const Y = y / k;
    for(let x = 0; x < w; x++, i += 4){
      const a = d[i + 3];
      if(a === 0 || a === 255) continue;
      const X = x / k;
      const n = vnoise(X / 1.6, Y / 1.6, s) * 0.55 + vnoise(X / 7, Y / 7, s + 1) * 0.45;
      let t = (a / 255 + n * rough - 0.5) / 0.14 + 0.5;
      t = t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
      d[i + 3] = t * 255;
    }
  }
  const c = cv.getContext('2d');
  c.clearRect(0, 0, w, h);
  c.putImageData(id, 0, 0);
  soft.width = soft.height = 0;
}

// the title run a 'type' figure draws, for loading its glyphs ahead
export function figureRuns(P){
  if((P.srcMode !== 'figure' && !figActive(P)) || P.figKind !== 'type' || !P.text) return [];
  const r = typeset(P.textFont).title;
  return [{ font: roleFont({ ...r, style: 'normal' }, 40), text: r.up ? String(P.text).toUpperCase() : String(P.text) }];
}
