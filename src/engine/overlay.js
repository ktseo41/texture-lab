// layers drawn after every effect, crisp: the subject image (an app screenshot)
// and, when placed on top, the text block. Stacking: texture, then the
// screenshot, then text — so a caption can sit over the screenshot's edge.
// The screenshot's pixels live here (not in params) like the source upload:
// they can't go into a share link.

import { drawText } from './text.js';
import { applyLetterpress } from './letterpress.js';

let shotImg = null;
let shotId = 0;
export function setShotImage(img){ shotImg = img; shotId++; clipCache.key = ''; }
export function clearShotImage(){
  shotImg = null;
  shotId++;
  if(clipCache.cv){ clipCache.cv.width = clipCache.cv.height = 0; clipCache.cv = null; }
  clipCache.key = '';
}
export function hasShotImage(){ return !!shotImg; }

// box in pixels of a w × h canvas: the image fit inside shotSize % of the canvas
export function shotBox(P, w = P.width, h = P.height){
  if(!shotImg || !P.shotOn) return null;
  const iw = shotImg.naturalWidth || shotImg.width, ih = shotImg.naturalHeight || shotImg.height;
  if(!iw || !ih) return null;
  const bw = P.shotSize / 100 * w, bh = P.shotSize / 100 * h;
  const ir = iw / ih;
  let dw = bw, dh = bw / ir;
  if(dh > bh){ dh = bh; dw = bh * ir; }
  return { x: P.shotX / 100 * w - dw / 2, y: P.shotY / 100 * h - dh / 2, w: dw, h: dh };
}

function roundRectPath(ctx, x, y, w, h, r){
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// the rounded, resampled screenshot, cached so dragging only moves it
const clipCache = { key: '', cv: null };
function clippedShot(P, dw, dh, transient = false){
  const W = Math.max(1, Math.round(dw)), H = Math.max(1, Math.round(dh));
  const k = P._k || 1;
  const key = [shotId, W, H, P.shotRadius, P.shotBorder, k].join('|');
  if(!transient && clipCache.key === key) return clipCache.cv;
  const cv = transient ? document.createElement('canvas') : (clipCache.cv || document.createElement('canvas'));
  const resized = cv.width !== W || cv.height !== H;
  if(resized){ cv.width = W; cv.height = H; }
  const c = cv.getContext('2d');
  if(!resized) c.clearRect(0, 0, W, H);
  c.save();
  roundRectPath(c, 0, 0, W, H, P.shotRadius);
  c.clip();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(shotImg, 0, 0, W, H);
  c.restore();
  if(P.shotBorder){
    // a light hairline just inside the edge (reads on dark backgrounds)
    const lw = Math.max(1, k);
    c.lineWidth = lw;
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    roundRectPath(c, lw / 2, lw / 2, W - lw, H - lw, P.shotRadius - lw / 2);
    c.stroke();
  }
  if(!transient) Object.assign(clipCache, { key, cv });
  return cv;
}

export function drawShot(P, ctx, w, h, cache){
  const b = shotBox(P, w, h);
  if(!b) return;
  const transient = !!(cache && cache.transient);
  const x = Math.round(b.x), y = Math.round(b.y);
  const cv = clippedShot(P, b.w, b.h, transient);
  const cw = cv.width, ch = cv.height;
  const m = Math.min(w, h);
  ctx.save();
  if(P.shotShadow > 0){
    // shadow sizes are fractions of the canvas, so they scale with export size
    const s = P.shotShadow;
    ctx.shadowColor = `rgba(0,0,0,${0.16 + 0.34 * s})`;
    ctx.shadowBlur = s * 0.07 * m;
    ctx.shadowOffsetY = s * 0.025 * m;
  }
  ctx.drawImage(cv, x, y);
  ctx.restore();
  if(transient){ cv.width = cv.height = 0; }
  if(P.shotBorder){
    // and a dark one just outside (reads on light backgrounds)
    const k = P._k || 1, lw = Math.max(1, k);
    ctx.save();
    ctx.lineWidth = lw;
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    roundRectPath(ctx, x - lw / 2, y - lw / 2, cw + lw, ch + lw, P.shotRadius + lw / 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ex (pipeline.js): lum = source brightness for the automatic ink;
// lpUnder = the impression of text printed into the texture (under the
// screenshot); lpTop = text on top, letterpressed instead of drawn flat
export function drawOverlays(P, ctx, w, h, cache, ex = {}){
  if(ex.lpUnder) applyLetterpress(ctx, ex.lpUnder);
  drawShot(P, ctx, w, h, cache);
  if(P.textPlace === 'top'){
    if(ex.lpTop) applyLetterpress(ctx, ex.lpTop);
    else drawText(P, ctx, w, h, ex.lum);
  }
}
