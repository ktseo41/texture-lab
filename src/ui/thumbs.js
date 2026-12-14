// small renders of a design (preset picker, variations sheet).
// renderAt(P, k < 1) draws the same picture with fewer pixels, but the halftone
// still draws every dot, so its cost does not shrink with the thumbnail. Below
// a couple of screen pixels per dot the eye only sees tone anyway, so
// thumbnails draw the dots no finer than MIN_PITCH css px: the look and the
// tone stay, the work drops by the square of the coarsening.
// The full-size preview and every export are never affected.

import { renderAt } from '../engine/pipeline.js';

const MIN_PITCH = 2.5;   // css px between dot centers, at least
// rough dot edges draw three shapes per dot; below this pitch (css px) the
// raggedness is far under a pixel, so thumbnails draw plain dots
const ROUGH_PITCH = 5;

export function thumbScale(P, cssW){
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  return cssW * dpr / P.width;
}

export function renderThumb(P, cssW, canvas){
  const k = thumbScale(P, cssW);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cell = Math.max(P.cell, MIN_PITCH * dpr / k);
  const Q = { ...P, cell };
  if(cell * k / dpr < ROUGH_PITCH) Q.roughness = 0;
  renderAt(Q, k, canvas);
  return canvas;
}

// let the page paint between two thumbnails
export const yieldFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
