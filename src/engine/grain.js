// grain & speckle stage — film grain (precomputed noise planes, amount and
// chroma applied cheaply per frame), plus dust and stray CMY ink flecks.
// Sizes follow P._k (output px per design px): grain blocks are grainSize
// design px wide and hashed per block, speckles keep their design positions.

import { hash3, mulberry32, hex2rgb } from './random.js';
import { risoInks } from './riso.js';

// noise for one grain block (hx, hy) → 4 values in -0.5..0.5
function fillBlock(n, i, hx, hy, seed){
  n[i]   = hash3(hx, hy, seed+21) - 0.5;
  n[i+1] = hash3(hx, hy, seed+55) - 0.5;
  n[i+2] = hash3(hx, hy, seed+89) - 0.5;
  n[i+3] = hash3(hx, hy, seed+123) - 0.5;
}

// full-frame noise planes, kept between frames so amount/chroma drags are cheap
function getGrainNoise(P, w, h, gs, cache){
  const gc = cache.grain;
  const key = [w, h, P.seed, gs].join('|');
  if(key !== gc.key){
    const n = new Float32Array(w*h*4);
    const seed = P.seed;
    for(let y=0; y<h; y++){
      const hy = (y/gs)|0, ro = y*w*4;
      for(let x=0; x<w; x++) fillBlock(n, ro + x*4, (x/gs)|0, hy, seed);
    }
    gc.n = n; gc.key = key;
  }
  return gc.n;
}

// big one-off renders (exports) skip the full-frame planes (16 bytes a pixel)
// and hash one row of blocks at a time
const FULL_CACHE_MAX = 6e6;

export function applyGrain(P, ctx, w, h, cache){
  const id = ctx.getImageData(0, 0, w, h), d = id.data;
  const gs = Math.max(1e-3, P.grainSize);
  // below one block per pixel (small thumbnails) a pixel averages several
  // blocks, which lowers the grain's contrast by about the block size
  const amt = P.grainAmt * 190 * Math.min(1, gs);
  const chroma = P.grainChroma;
  const mid = P.grainMid || 0;
  const inv = 1 - chroma;

  let full = null, row = null, hxOf = null, lastHy = -1;
  if(!cache.transient && w*h <= FULL_CACHE_MAX) full = getGrainNoise(P, w, h, gs, cache);
  else {
    row = new Float32Array(w*4);
    hxOf = new Int32Array(w);
    for(let x=0; x<w; x++) hxOf[x] = (x/gs)|0;
  }

  for(let y=0; y<h; y++){
    let n, no;
    if(full){ n = full; no = y*w*4; }
    else {
      const hy = (y/gs)|0;
      if(hy !== lastHy){
        for(let x=0; x<w; x++){
          if(x > 0 && hxOf[x] === hxOf[x-1]) row.copyWithin(x*4, x*4 - 4, x*4);
          else fillBlock(row, x*4, hxOf[x], hy, P.seed);
        }
        lastHy = hy;
      }
      n = row; no = 0;
    }
    const ro = y*w*4;
    if(mid > 0){
      // mid-tone weighting: grain gathers in mid brightness, shadows/highlights stay clean
      for(let x=0; x<w; x++){
        const i = ro + x*4, j = no + x*4;
        const l = (d[i] + d[i+1] + d[i+2]) / 765;
        const wgt = (1 - mid) + mid * 1.8 * 4 * l * (1 - l);
        const nL = n[j] * amt * wgt, cA = amt * chroma * wgt;
        d[i]   += nL*inv + n[j+1]*cA;
        d[i+1] += nL*inv + n[j+2]*cA;
        d[i+2] += nL*inv + n[j+3]*cA;
      }
    } else if(chroma > 0){
      for(let x=0; x<w; x++){
        const i = ro + x*4, j = no + x*4;
        const nL = n[j] * amt;
        d[i]   += nL*inv + n[j+1]*amt*chroma;
        d[i+1] += nL*inv + n[j+2]*amt*chroma;
        d[i+2] += nL*inv + n[j+3]*amt*chroma;
      }
    } else {
      for(let x=0; x<w; x++){
        const i = ro + x*4, j = no + x*4;
        const nL = n[j] * amt;
        d[i] += nL; d[i+1] += nL; d[i+2] += nL;
      }
    }
  }
  ctx.putImageData(id, 0, 0);
}

export function drawSpeckles(P, ctx, w, h){
  const k = P._k || 1;
  const area = w * h / (k * k);        // counted in design px: same specks at any size
  const rng = mulberry32(P.seed * 733 + 19);

  // a riso print strays in its own inks
  const riso = P.htOn && P.printMode === 'riso';
  const inks = riso ? risoInks(P) : null;
  const darkInk = riso ? inks.reduce((a, c) => {
    const l = x => hex2rgb(x).reduce((s, v) => s + v, 0);
    return l(c) < l(a) ? c : a;
  }) : P.kInk;
  if(P.fleck > 0){
    // tiny stray-ink flecks like plate noise
    const cols = riso ? inks : [P.cInk, P.mInk, P.yInk, '#ff2222', '#2266ff', '#22ddff'];
    const count = Math.floor(area / 900 * P.fleck);
    for(let i=0; i<count; i++){
      const x = rng()*w, y = rng()*h;
      const r = (0.5 + rng()*rng()*2.4) * k;
      ctx.fillStyle = cols[(rng()*cols.length)|0];
      ctx.globalAlpha = 0.5 + rng()*0.5;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r*(0.4+rng()*0.6), rng()*3.14, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if(P.dust > 0){
    const count = Math.floor(area / 700 * P.dust);
    for(let i=0; i<count; i++){
      const x = rng()*w, y = rng()*h;
      const r = (0.3 + rng()*rng()*1.4) * k;
      ctx.fillStyle = rng() < 0.5 ? P.paper : darkInk;
      ctx.globalAlpha = 0.35 + rng()*0.5;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
