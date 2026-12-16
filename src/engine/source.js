// source stage — the continuous-tone base image that later stages
// separate into CMYK and screen into dots.

import { mulberry32, hex2rgb, vnoise } from './random.js';
import { drawText, clearTextCache } from './text.js';
import { isLockup, textParts } from './lockup.js';
import { renderFigure, figActive, figureLayer } from './figure.js';

let uploadedImg = null;
let uploadId = 0;

export function setUploadedImage(img){
  uploadedImg = img;
  uploadId++;
}
export function clearUploadedImage(){
  uploadedImg = null;
  uploadId++;
}
export function hasUploadedImage(){ return !!uploadedImg; }

// bumped when webfonts finish loading so cached text renders with the real font
let fontGen = 0;
export function bumpFontGen(){ fontGen++; clearTextCache(); }
export function getFontGen(){ return fontGen; }

// every text param: the simple block's, the template's slots and its ink
const TEXT_KEYS = P => Object.keys(P).filter(k => k.startsWith('text')).sort();

export function sourceKey(P){
  // text params only matter while the text is drawn into the source; on top
  // it is an overlay, so moving it does not re-render the texture
  const txt = textParts(P).src
    ? [1, ...TEXT_KEYS(P).map(k => P[k]), fontGen, P.htOn, P.paper]   // a template's band follows the paper
    : [0];
  const paint = figActive(P) && P.figMode === 'paint';
  return [P.width, P.height, P._k, P.seed, P.srcMode, P.srcBg, P.srcC1, P.srcC2, P.srcC3,
    P.srcC4, P.srcC5, P.blobColors,
    P.blobCount, P.blobScale, P.blobIrregular, P.blobSoft, P.gradAngle,
    P.streakCount, P.streakCurve, P.streakWidth, P.streakRainbow, P.streakHue,
    P.glowX, P.glowY, P.glowSize, P.glowRound, P.glowSoft, P.glowWarp,
    P.srcContrast, P.srcBright, P.posterize,
    ...(P.srcMode === 'figure' ? [P.figKind, P.figX, P.figY, P.figSize, P.figCount, P.figAngle, P.figColors, P.figWander,
      P.figKind === 'type' ? P.textFont + '\u0001' + P.text + '\u0001' + fontGen : ''] : []),
    ...(P.srcMode === 'figure' && (P.figKind === 'frame' || P.figKind === 'arch') ? [P.figH, P.figRound] : []),
    ...(paint ? ['paint', P.figKind, P.figX, P.figY, P.figSize, P.figCount, P.figAngle, P.figColors, P.figWander,
      P.figH, P.figRound, P.figBlend, P.figInk, P.figInk2, P.figEdge,
      P.figKind === 'type' ? P.textFont + '\u0001' + P.text + '\u0001' + fontGen : ''] : []),
    ...txt, uploadId].join('|');
}

export function renderSource(P, srcCanvas, needData = false){
  const w = P.width, h = P.height;
  const resized = srcCanvas.width !== w || srcCanvas.height !== h;
  if(resized){ srcCanvas.width = w; srcCanvas.height = h; }
  const ctx = srcCanvas.getContext('2d');
  if(!resized) ctx.clearRect(0, 0, w, h);
  const rng = mulberry32(P.seed * 1013 + 77);

  if(P.srcMode === 'image' && uploadedImg){
    const ir = uploadedImg.width / uploadedImg.height, cr = w/h;
    let dw, dh;
    if(ir > cr){ dh = h; dw = h*ir; } else { dw = w; dh = w/ir; }
    ctx.drawImage(uploadedImg, (w-dw)/2, (h-dh)/2, dw, dh);
  } else if(P.srcMode === 'figure'){
    renderFigure(P, ctx, w, h);
  } else if(P.srcMode === 'streaks'){
    renderStreaks(P, ctx, w, h);
  } else if(P.srcMode === 'glow'){
    renderGlow(P, ctx, w, h);
  } else if(P.srcMode === 'linear'){
    const a = P.gradAngle * Math.PI / 180;
    const rl = (Math.abs(Math.cos(a))*w + Math.abs(Math.sin(a))*h) / 2;
    const g = ctx.createLinearGradient(
      w/2 - Math.cos(a)*rl, h/2 - Math.sin(a)*rl,
      w/2 + Math.cos(a)*rl, h/2 + Math.sin(a)*rl);
    g.addColorStop(0, P.srcC2);
    g.addColorStop(0.5, P.srcC1);
    g.addColorStop(1, P.srcBg);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  } else {
    // organic blobs: clusters of sub-blobs on a low-res canvas, upscaled + blurred
    const sc = 4;
    const lw = Math.ceil(w/sc), lh = Math.ceil(h/sc);
    const lo = document.createElement('canvas');
    lo.width = lw; lo.height = lh;
    const lctx = lo.getContext('2d');
    lctx.fillStyle = P.srcBg; lctx.fillRect(0, 0, lw, lh);
    const cols = [P.srcC1, P.srcC2, P.srcC3, P.srcC4, P.srcC5]
      .slice(0, Math.max(1, Math.min(5, P.blobColors || 3)));
    const irr = P.blobIrregular;
    for(let i=0; i<P.blobCount; i++){
      const cx = rng()*lw, cy = rng()*lh;
      const r = (0.25 + rng()*0.9) * Math.min(lw,lh) * P.blobScale/100;
      const [cr_, cg_, cb_] = hex2rgb(cols[i % cols.length]);
      const sub = 1 + Math.round(irr * 5 * (0.5 + rng()*0.5));
      for(let s2=0; s2<sub; s2++){
        let bx = cx, by = cy, br = r;
        if(s2 > 0){
          const aa = rng()*6.2832, dd = rng()*r*0.85*irr;
          bx = cx + Math.cos(aa)*dd;
          by = cy + Math.sin(aa)*dd * (0.6 + rng()*0.5); // slight anisotropy
          br = r * (0.3 + rng()*0.55);
        } else if(sub > 1){
          br = r * (0.55 + rng()*0.3);
        }
        const g = lctx.createRadialGradient(bx, by, 0, bx, by, br);
        const inner = 0.15 + (1-irr)*0.25;
        g.addColorStop(0, `rgba(${cr_},${cg_},${cb_},0.95)`);
        g.addColorStop(inner, `rgba(${cr_},${cg_},${cb_},${0.75 + irr*0.15})`);
        g.addColorStop(1, `rgba(${cr_},${cg_},${cb_},0)`);
        lctx.fillStyle = g;
        lctx.fillRect(bx-br, by-br, br*2, br*2);
      }
    }
    ctx.fillStyle = P.srcBg; ctx.fillRect(0, 0, w, h);
    const blur = P.blobSoft;
    const pad = blur * 1.2;
    if(blur > 0) ctx.filter = `blur(${blur}px)`;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(lo, -pad, -pad, w + pad*2, h + pad*2);
    ctx.filter = 'none';
  }

  // contrast / brightness / posterize
  let imgData = null;
  if(P.srcContrast !== 0 || P.srcBright !== 0 || P.posterize >= 2){
    const id = ctx.getImageData(0, 0, w, h), d = id.data;
    const cf = (259 * (P.srcContrast + 255)) / (255 * (259 - P.srcContrast));
    const br = P.srcBright;
    const lv = P.posterize;
    for(let i=0; i<d.length; i+=4){
      for(let j=0; j<3; j++){
        let v = cf * (d[i+j] - 128) + 128 + br;
        if(lv >= 2) v = Math.round(Math.round(v / 255 * (lv-1)) / (lv-1) * 255);
        d[i+j] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
    }
    ctx.putImageData(id, 0, 0);
    if(needData) imgData = d;
  }

  // paint: the figure in its own inks over the texture's source, so the
  // print stage screens it and the glass bends it like the rest
  if(figActive(P) && P.figMode === 'paint'){
    const lay = figureLayer(P, w, h);
    ctx.save();
    if(P.figBlend === 'multiply' || P.figBlend === 'screen') ctx.globalCompositeOperation = P.figBlend;
    ctx.drawImage(lay, 0, 0);
    ctx.restore();
    lay.width = lay.height = 0;
    imgData = null;
  }

  // text — drawn last so contrast/posterize don't shift its color;
  // downstream halftone/grain screens it into the pattern
  const tp = textParts(P);
  if(tp.src){
    // a template's automatic ink follows the picture's brightness, measured
    // before the text goes in
    let lum;
    if(isLockup(P) && P.textInkAuto) lum = srcCanvas._lum = sourceLum(srcCanvas);
    drawText(P, ctx, w, h, lum, tp.src);
    imgData = null;
  }
  return imgData;
}

// mean brightness (0..1) of a canvas, from a small downscaled copy
const lumCv = document.createElement('canvas');
export function sourceLum(cv){
  if(!cv.width || !cv.height) return 0.5;
  lumCv.width = 8; lumCv.height = 8;
  const c = lumCv.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(cv, 0, 0, 8, 8);
  const d = c.getImageData(0, 0, 8, 8).data;
  let s = 0;
  for(let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  return s / 64 / 255;
}

// rotate a 0..1 rgb color around the hue wheel (deg), keeping lightness and saturation
function hueRot(c, deg){
  const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if(mx === mn) return c.slice();
  const dd = mx - mn, s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
  let hh = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
  hh = ((hh / 6 + deg / 360) % 1 + 1) % 1;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t % 1 + 1) % 1;
    return t < 1/6 ? p + (q - p) * 6 * t : t < 1/2 ? q : t < 2/3 ? p + (q - p) * (2/3 - t) * 6 : p; };
  return [f(hh + 1/3), f(hh), f(hh - 1/3)];
}

/* ---- light streaks: a backlit surface — crisp bright rim, wide glow falling off into
   the lit side, near-black on the other; R and B are offset at the rim like a lens fringe ---- */
function renderStreaks(P, ctx, w, h){
  const sc = 2, lw = Math.ceil(w/sc), lh = Math.ceil(h/sc);
  const lo = document.createElement('canvas'); lo.width = lw; lo.height = lh;
  const lctx = lo.getContext('2d');
  const id = lctx.createImageData(lw, lh), d = id.data;
  const rng = mulberry32(P.seed * 7919 + 3);
  const bg = hex2rgb(P.srcBg).map(v => v/255);
  const rim = hex2rgb(P.srcC1).map(v => v/255);
  const body = hex2rgb(P.srcC2).map(v => v/255);
  // color drift inside the lit surface: toward violet in some places, toward sky blue in others,
  // and a pale lavender band between the body and the white rim
  const hv = P.streakHue;
  const bodyV = hueRot(body, 28), bodyC = hueRot(body, -26);
  const lav = bodyV.map((v, i) => v + (rim[i] - v) * 0.55);
  const bp = [0, 0, 0];
  const warm = hex2rgb(P.srcC3).map(v => v/255);
  const L = Math.min(w, h);
  const a = P.gradAngle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const n = Math.max(1, P.streakCount|0);
  const st = [];
  for(let k=0; k<n; k++){
    const u0 = (rng()-0.5) * 0.5;
    st.push({
      o: (n === 1 ? 0 : (k/(n-1) - 0.5) * 0.42) + (rng()-0.5)*0.14,
      A: P.streakCurve * 0.32 * (0.6 + rng()*0.8) * (rng() < 0.5 ? -1 : 1),
      kk: 1.5 + P.streakCurve * 5 * (0.6 + rng()*0.8),
      u0,
      W: P.streakWidth / 100 * (0.7 + rng()*0.6),
      side: n === 2 ? (k === 0 ? 1 : -1) * (rng() < 0.5 ? -1 : 1) : (rng() < 0.5 ? -1 : 1),
      uc: u0 + (rng()-0.5) * 0.3,               // brightest point along the rim
      span: 0.45 + rng()*0.45,
      amp: 0.8 + rng()*0.4,
    });
  }
  // two streaks face each other (hourglass) when their lit sides point apart
  if(n === 2 && st[0].side === st[1].side) st[1].side *= -1;
  const ew = 0.0045;                            // rim sharpness (fraction of the short side)
  const fr = 0.0015 + P.streakRainbow * 0.007;  // red/blue offset at the rim
  const sm = (e) => e <= 0 ? 0 : e >= 1 ? 1 : e*e*(3-2*e);
  const lit = (t, W) => {
    const edge = sm((t + ew) / (2*ew));
    const tp = t > 0 ? t : 0;
    const bodyI = Math.exp(-Math.pow(tp / W, 1.1));
    const rimI = Math.exp(-tp / (W*0.045)) * 1.6 + Math.exp(-tp / (W*0.22)) * 0.7;
    const halo = t < 0 ? Math.exp(t / (W*0.04)) * 0.3 : 0;
    return edge * (0.75*bodyI + rimI) + (1 - edge) * halo;
  };
  const I = [0, 0, 0];
  for(let y=0; y<lh; y++){
    for(let x=0; x<lw; x++){
      const X = (x*sc - w/2) / L, Y = (y*sc - h/2) / L;
      const u = X*ca + Y*sa, v = -X*sa + Y*ca;
      I[0] = I[1] = I[2] = 0;
      let p1 = 0, p2 = 0;
      for(const s of st){
        const th = Math.tanh((u - s.u0) * s.kk);
        const c = s.o + s.A * th;
        const dc = s.A * s.kk * (1 - th*th);
        const t = (v - c) / Math.sqrt(1 + dc*dc) * s.side;
        if(t < -0.25) continue;
        const env = s.amp * (0.12 + 0.88 * Math.exp(-(((u - s.uc) / s.span) ** 2)));
        // the fringe shows mostly where the rim is brightest
        const f2 = fr * env;
        I[0] += env * lit(t + f2, s.W);         // red spills outward past the rim
        const g = env * lit(t, s.W);
        I[1] += g;
        // keep the two strongest lights to find where lobes meet
        if(g > p1){ p2 = p1; p1 = g; } else if(g > p2) p2 = g;
        I[2] += env * lit(t - f2*0.6, s.W);     // blue stays inside
      }
      const q = (y*lw + x)*4;
      if(hv > 0){
        const tn = vnoise(X * 1.4, Y * 1.4, P.seed + 31) * 1.6 * hv;
        const tgt = tn > 0 ? bodyV : bodyC, k = Math.min(1, Math.abs(tn));
        for(let ch=0; ch<3; ch++) bp[ch] = body[ch] + (tgt[ch] - body[ch]) * k;
      } else { bp[0] = body[0]; bp[1] = body[1]; bp[2] = body[2]; }
      // a warm flare where two lobes meet (color 3)
      // only the rims count (overlapping bodies stay blue)
      const wm = n > 1 ? sm((Math.sqrt(p1 * p2) - 0.4) / 0.9) * (0.4 + P.streakRainbow * 0.6) : 0;
      for(let ch=0; ch<3; ch++){
        const Ic = I[ch];
        const m = sm((Ic - 0.45) / 1.1);        // body color -> rim color as light builds
        // body -> lavender -> rim, so the glow passes through a soft violet before going white
        const mid = hv > 0 ? bp[ch] + (lav[ch] - bp[ch]) * hv : bp[ch];
        let col = m < 0.5 ? bp[ch] + (mid - bp[ch]) * (m * 2) : mid + (rim[ch] - mid) * ((m - 0.5) * 2);
        col += (warm[ch] - col) * wm;
        const al = 1 - Math.exp(-1.7 * Ic);
        d[q+ch] = 255 * (bg[ch] + (col - bg[ch]) * al);
      }
      d[q+3] = 255;
    }
  }
  lctx.putImageData(id, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.filter = `blur(${0.6 * (P._k || 1)}px)`;
  ctx.drawImage(lo, 0, 0, w, h);
  ctx.filter = 'none';
}

/* ---- glow: a soft rounded light field on a dark ground, core -> mid -> rim -> background ---- */
function renderGlow(P, ctx, w, h){
  const sc = 2, lw = Math.ceil(w/sc), lh = Math.ceil(h/sc);
  const lo = document.createElement('canvas'); lo.width = lw; lo.height = lh;
  const lctx = lo.getContext('2d');
  const id = lctx.createImageData(lw, lh), d = id.data;
  // colors run across the glow along the gradient angle (color 3 -> 2 -> 1);
  // the shape is only a soft mask, so the field never reads as a target
  const ramp = [P.srcC3, P.srcC2, P.srcC1].map(hex2rgb);
  const bg = hex2rgb(P.srcBg);
  const soft = Math.max(0.05, P.glowSoft);
  const cx = P.glowX/100 * lw, cy = P.glowY/100 * lh;
  const a = P.glowSize/100 * lw/2, b = P.glowSize/100 * lh/2;
  const pe = 2 + P.glowRound * 6;           // 2 = ellipse, 8 = rounded rectangle
  const ang = P.gradAngle * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang);
  const warp = P.glowWarp, seed = P.seed;
  const sm = t => t*t*(3-2*t);
  for(let y=0; y<lh; y++){
    for(let x=0; x<lw; x++){
      const nx = x/lw*2.2, ny = y/lh*2.2;
      const wx = vnoise(nx, ny, seed+11) * warp;
      const wy = vnoise(nx + 7, ny, seed+13) * warp;
      const X = (x - cx)/a + wx, Y = (y - cy)/b + wy;
      const r = Math.pow(Math.pow(Math.abs(X), pe) + Math.pow(Math.abs(Y), pe), 1/pe);
      // mask: full inside, soft falloff into the background
      const m = 1 - sm(Math.min(1, Math.max(0, (r - (1 - soft*0.6)) / (soft*1.6))));
      // color position along the angle, bent by a second, slower noise
      let t = 0.5 + 0.5 * (X*ca + Y*sa) / 1.15 + vnoise(nx*0.7 + 3, ny*0.7, seed+17) * warp * 0.6;
      t = Math.min(1, Math.max(0, t)) * 2;
      const k = t >= 1 ? 1 : 0, f = t - k;
      const A = ramp[k], B = ramp[k+1];
      const q = (y*lw + x)*4;
      for(let c=0; c<3; c++){
        const col = A[c] + (B[c]-A[c])*f;
        d[q+c] = bg[c] + (col - bg[c]) * m;
      }
      d[q+3] = 255;
    }
  }
  lctx.putImageData(id, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.filter = `blur(${2 * (P._k || 1)}px)`;
  ctx.drawImage(lo, 0, 0, w, h);
  ctx.filter = 'none';
}
