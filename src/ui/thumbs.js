// small renders of a design (preset picker, variations sheet).
// renderAt(P, k < 1) draws the same picture with fewer pixels, but the halftone
// still draws every dot, so its cost does not shrink with the thumbnail. Below
// a few backing pixels per dot the eye only sees tone anyway, so thumbnails
// draw the dots no finer than MIN_PITCH_PX backing pixels: the look and tone
// stay, the work drops by the square of the coarsening.
// Poster looks (textOn) are rendered at a higher internal width and downscaled
// in steps with high-quality smoothing so display titles and small lines stay
// sharp instead of aliasing at tiny canvas font sizes.
// The full-size preview and every export are never affected.

import { renderAt } from '../engine/pipeline.js';

const MIN_PITCH_PX = 3;     // backing px between dot centers, at least
// rough dot edges draw three shapes per dot; below this pitch (backing px) the
// raggedness is subpixel, so thumbnails draw plain dots
const ROUGH_PITCH_PX = 6;
// supersampling bounds for poster looks (textOn)
const POSTER_SS_MIN = 220;  // minimum internal width (px) for crisp type
const POSTER_SS_MAX = 300;  // cap on longest side (px) so tall formats stay fast

export function thumbDpr(){
  return Math.min(3, Math.max(1, window.devicePixelRatio || 1));
}

export function thumbScale(P, cssW, dpr = thumbDpr()){
  return cssW * dpr / P.width;
}

function downscale(src, dst, targetW, targetH){
  let cur = src;
  // step down by half when shrinking more than 2x so thin strokes do not drop out
  while(cur.width > targetW * 2 || cur.height > targetH * 2){
    const nw = Math.max(targetW, Math.round(cur.width / 2));
    const nh = Math.max(targetH, Math.round(cur.height / 2));
    const tmp = document.createElement('canvas');
    tmp.width = nw; tmp.height = nh;
    const tc = tmp.getContext('2d');
    tc.imageSmoothingEnabled = true;
    tc.imageSmoothingQuality = 'high';
    tc.drawImage(cur, 0, 0, nw, nh);
    if(cur !== src){ cur.width = cur.height = 0; }
    cur = tmp;
  }
  dst.width = targetW;
  dst.height = targetH;
  const ctx = dst.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cur, 0, 0, targetW, targetH);
  if(cur !== src){ cur.width = cur.height = 0; }
  return dst;
}

export function renderThumb(P, cssW, canvas, opts){
  const dpr = opts?.dpr ?? thumbDpr();
  const targetW = opts?.pxW || Math.max(1, Math.round(cssW * dpr));
  const targetH = opts?.pxH || Math.max(1, Math.round((opts?.cssH ?? (cssW * P.height / P.width)) * dpr));

  // supersample poster looks so small type and knockout halftones stay legible
  let ss = 1;
  if(P.textOn){
    const want = Math.max(targetW * 1.75, POSTER_SS_MIN) / Math.max(1, targetW);
    const cap = POSTER_SS_MAX / Math.max(targetW, targetH, 1);
    ss = Math.max(1, Math.min(want, cap));
  }

  const k = (targetW * ss) / P.width;
  const cell = Math.max(P.cell, MIN_PITCH_PX / k);
  const Q = { ...P, cell };
  if(cell * k < ROUGH_PITCH_PX) Q.roughness = 0;

  if(ss > 1.01){
    const raw = renderAt(Q, k, document.createElement('canvas'));
    downscale(raw, canvas, targetW, targetH);
    raw.width = raw.height = 0;
    return canvas;
  }

  renderAt(Q, k, canvas);
  if(canvas.width !== targetW || canvas.height !== targetH){
    const raw = document.createElement('canvas');
    raw.width = canvas.width; raw.height = canvas.height;
    raw.getContext('2d').drawImage(canvas, 0, 0);
    downscale(raw, canvas, targetW, targetH);
    raw.width = raw.height = 0;
  }
  return canvas;
}

// let the page paint between two thumbnails
export const yieldFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
