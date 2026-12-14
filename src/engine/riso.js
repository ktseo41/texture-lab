// risograph stage — the alternative to the CMYK halftone.
// The source is split into the user's 2–3 spot inks (not into CMYK: there all
// the darkness lands on K, so spot-ink palettes print K-heavy). Each pixel's
// colour, as optical density against the paper, is matched by a non-negative
// least-squares mix of the inks' densities. A 64³ lookup table holds the mix
// for every colour, so the per-pixel work is a lookup.
// Printing: each ink drum lands slightly off register; the ink goes down as a
// grainy stochastic screen (not dots), mottles in soft patches, skips where the
// paper tooth stands up, and the paper itself shows its fibre.
//
// Scale: every noise is laid on a grid of design pixels and read bilinearly,
// so ×1 and ×4 are the same print (at ×4 a grain is 4 px across and round,
// with its contrast kept by normalising for the interpolation). Small renders
// (k < 1) read one grain per output pixel and weaken it by k, as averaging
// k⁻² grains would. Offsets (misreg) are design px scaled by scaleParams.

import { hash3, vnoise, hex2rgb } from './random.js';

const BITS = 6, LV = 1 << BITS, SH = 8 - BITS;

function invert(m){
  const n = m.length, a = m.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)]);
  for(let i = 0; i < n; i++){
    let p = i;
    for(let r = i + 1; r < n; r++) if(Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    [a[i], a[p]] = [a[p], a[i]];
    const d = a[i][i] || 1e-6;
    for(let j = 0; j < 2 * n; j++) a[i][j] /= d;
    for(let r = 0; r < n; r++) if(r !== i){ const f = a[r][i]; for(let j = 0; j < 2 * n; j++) a[r][j] -= f * a[i][j]; }
  }
  return a.map(r => r.slice(n));
}

// ink densities against the paper; one least-squares solver per subset of inks
function separation(inks, paperHex){
  const K = inks.length;
  const pp = hex2rgb(paperHex).map(v => Math.max(v, 1) / 255);
  const D = inks.map(c => hex2rgb(c).map((v, ch) => Math.max(0, -Math.log(Math.max(v / 255, 0.02) / pp[ch]))));
  const solvers = [];
  for(let mask = 1; mask < 1 << K; mask++){
    const idx = [];
    for(let k = 0; k < K; k++) if(mask & 1 << k) idx.push(k);
    const A = idx.map(i => idx.map(j => {
      let s = 0;
      for(let ch = 0; ch < 3; ch++) s += D[i][ch] * D[j][ch];
      return s + (i === j ? 0.02 : 0);
    }));
    const inv = invert(A);
    const M = Array.from({ length: K }, () => [0, 0, 0]);
    idx.forEach((i, a) => {
      for(let ch = 0; ch < 3; ch++){
        let s = 0;
        idx.forEach((j, b) => { s += inv[a][b] * D[j][ch]; });
        M[i][ch] = s;
      }
    });
    solvers[mask] = M;
  }
  // density of a pixel value per channel
  const OD = [0, 1, 2].map(ch => {
    const t = new Float32Array(LV);
    for(let q = 0; q < LV; q++){
      const v = ((q << SH) + (1 << SH) / 2) / 255;
      t[q] = Math.max(0, -Math.log(Math.max(v, 0.01) / pp[ch]));
    }
    return t;
  });
  const lut = new Float32Array(LV * LV * LV * K);
  const c = new Float64Array(K);
  for(let r = 0, o = 0; r < LV; r++) for(let g = 0; g < LV; g++) for(let b = 0; b < LV; b++, o += K){
    const o0 = OD[0][r], o1 = OD[1][g], o2 = OD[2][b];
    let mask = (1 << K) - 1;
    for(let it = 0; it < K; it++){
      const M = solvers[mask];
      let worst = -1, wv = 0;
      for(let k = 0; k < K; k++){
        c[k] = mask & 1 << k ? M[k][0] * o0 + M[k][1] * o1 + M[k][2] * o2 : 0;
        if(c[k] < wv){ wv = c[k]; worst = k; }
      }
      if(worst < 0) break;
      mask ^= 1 << worst;              // the bit is set: drop that ink
      if(!mask){ c.fill(0); break; }
    }
    for(let k = 0; k < K; k++) lut[o + k] = c[k] > 0 ? c[k] : 0;
  }
  return lut;
}

export function risoInks(P){
  return [P.risoInk1, P.risoInk2, P.risoInk3].slice(0, P.risoCount >= 3 ? 3 : 2);
}

// noise grids (0..255): per-ink grain, paper fibre, mottle
function grids(P, w, h, cell, K){
  const k = P._k || 1;
  const GW = Math.ceil(w / cell) + 2, GH = Math.ceil(h / cell) + 2;
  const toD = cell / k;                       // grid step in design px
  const n = GW * GH, seed = P.seed;
  const grain = [];
  for(let i = 0; i < K; i++){
    const g = new Uint8Array(n), s = seed + 7919 * (i + 1);
    for(let y = 0, o = 0; y < GH; y++) for(let x = 0; x < GW; x++, o++) g[o] = hash3(x, y, s) * 255;
    grain.push(g);
  }
  // fibre: streaky, about 3 design px along, 1 across
  const fib = new Uint8Array(n);
  for(let y = 0, o = 0; y < GH; y++){
    const dy = y * toD;
    for(let x = 0; x < GW; x++, o++){
      const dx = x * toD;
      const v = vnoise(dx / 3, dy / 1.2, seed + 501) * 0.7 + vnoise(dx / 14, dy / 2.5, seed + 502) * 0.3;
      fib[o] = Math.max(0, Math.min(255, (v * 0.5 + 0.5) * 255));
    }
  }
  // mottle: soft patches a 1/18 and a 1/70 of the shorter side across, on a
  // coarse lattice and spread bilinearly
  const Sd = Math.min(w, h) / k;
  const step = Math.max(1, Math.round(Sd / 220));      // design px per lattice cell
  const LW = Math.ceil(GW * toD / step) + 2, LH = Math.ceil(GH * toD / step) + 2;
  const lat = new Float32Array(LW * LH);
  for(let y = 0; y < LH; y++) for(let x = 0; x < LW; x++){
    const dx = x * step, dy = y * step;
    lat[y * LW + x] = 0.6 * (vnoise(dx / (Sd / 18), dy / (Sd / 18), seed + 601) * 0.5 + 0.5)
      + 0.4 * (vnoise(dx / (Sd / 70), dy / (Sd / 70), seed + 602) * 0.5 + 0.5);
  }
  const mot = new Uint8Array(n);
  for(let y = 0, o = 0; y < GH; y++){
    const ly = y * toD / step, ly0 = ly | 0, fy = ly - ly0;
    for(let x = 0; x < GW; x++, o++){
      const lx = x * toD / step, lx0 = lx | 0, fx = lx - lx0;
      const a = lat[ly0 * LW + lx0], b = lat[ly0 * LW + lx0 + 1];
      const c = lat[(ly0 + 1) * LW + lx0], d = lat[(ly0 + 1) * LW + lx0 + 1];
      mot[o] = ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy) * 255;
    }
  }
  return { GW, GH, grain, fib, mot };
}

// output px -> grid cell index and weight, per column / row
function axis(len, cell, G){
  const i0 = new Int32Array(len), f = new Float32Array(len), nv = new Float32Array(len);
  for(let p = 0; p < len; p++){
    let g = (p + 0.5) / cell - 0.5;
    if(g < 0) g = 0;
    let gi = g | 0;
    if(gi > G - 2) gi = G - 2;
    const fr = Math.min(1, g - gi);
    i0[p] = gi; f[p] = fr; nv[p] = fr * fr + (1 - fr) * (1 - fr);
  }
  return { i0, f, nv };
}

export function risoKey(P){
  return [P._k, P.seed, P.paper, P.misreg, P.risoCount, ...risoInks(P), P.risoDensity, P.risoGrain,
    P.risoMottle, P.risoTooth].join(',');
}

// draw the riso print of src (RGBA bytes, w × h) into ctx
export function renderRiso(P, src, w, h, ctx, cache){
  const k = P._k || 1;
  const inks = risoInks(P), K = inks.length;
  const R = cache.riso || (cache.riso = {});
  const sepKey = inks.join(',') + '|' + P.paper;
  if(R.sepKey !== sepKey){ R.lut = separation(inks, P.paper); R.sepKey = sepKey; }
  const lut = R.lut;
  const cell = Math.max(1, k);
  const gKey = [w, h, k, P.seed, K].join(',');
  let Gd = R.gKey === gKey ? R.grids : null;
  if(!Gd){
    Gd = grids(P, w, h, cell, K);
    if(!cache.transient){ R.grids = Gd; R.gKey = gKey; }
  }
  const { GW, GH, grain, fib, mot } = Gd;
  const ax = axis(w, cell, GW), ay = axis(h, cell, GH);

  const thin = k < 1 ? k : 1;                // small renders: grain averages out
  const grainAmt = P.risoGrain * 2 * thin, mottle = P.risoMottle, tooth = P.risoTooth * Math.min(1, k * 3);
  const dens = P.risoDensity;
  const pp = hex2rgb(P.paper).map(v => v / 255);
  const I = inks.map(c => hex2rgb(c).map(v => 1 - v / 255));   // what each ink takes away
  // misregistration: ink 1 is the key, the others land a little off
  const off = inks.map((_, i) => {
    if(i === 0 || !(P.misreg > 0)) return [0, 0];
    const a = hash3(i, 1, P.seed + 313) * 6.2832, m = P.misreg * (0.6 + 0.4 * hash3(i, 2, P.seed + 313));
    return [Math.round(Math.cos(a) * m), Math.round(Math.sin(a) * m)];
  });

  const out = ctx.createImageData(w, h), od = out.data;
  const bil = (A, j0, fy, i0, fx) => {
    const a = A[j0 + i0], b = A[j0 + i0 + 1], c = A[j0 + GW + i0], d = A[j0 + GW + i0 + 1];
    return ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy) / 255;
  };
  const sxs = off.map(o => o[0]), sys = off.map(o => o[1]);
  for(let y = 0; y < h; y++){
    const j0 = ay.i0[y] * GW, fy = ay.f[y];
    const syk = sys.map(oy => { const s = y - oy; return s < 0 ? 0 : s >= h ? h - 1 : s; });
    for(let x = 0; x < w; x++){
      const i0 = ax.i0[x], fx = ax.f[x];
      const fb = bil(fib, j0, fy, i0, fx);
      const mt = bil(mot, j0, fy, i0, fx);
      // paper with its tooth: fibres a touch lighter and darker
      const tone = 1 - tooth * (fb - 0.5) * 0.5;
      let r = pp[0] * tone, g = pp[1] * tone, b = pp[2] * tone;
      for(let c = 0; c < K; c++){
        let sx = x - sxs[c];
        sx = sx < 0 ? 0 : sx >= w ? w - 1 : sx;
        const sy = syk[c];
        const q = (sy * w + sx) * 4;
        const li = (((src[q] >> SH) * LV + (src[q + 1] >> SH)) * LV + (src[q + 2] >> SH)) * K + c;
        let d = lut[li] * dens;
        if(d <= 0.002 && grainAmt === 0) continue;
        // grain at the drum's own position, contrast kept under interpolation
        const gj = ay.i0[sy] * GW, gi = ax.i0[sx];
        const n = (bil(grain[c], gj, ay.f[sy], gi, ax.f[sx]) - 0.5) / Math.sqrt(ax.nv[sx] * ay.nv[sy]);
        const dm = d < 0 ? 0 : d > 1 ? 1 : d;
        d += n * grainAmt * (0.12 + 3.2 * dm * (1 - dm));
        d *= 1 - mottle * mt * (d + 0.2 < 1 ? d + 0.2 : 1);
        d *= 1 - tooth * 0.6 * (fb > 0.55 ? fb - 0.55 : 0);
        if(d <= 0) continue;
        if(d > 1) d = 1;
        r *= 1 - d * I[c][0]; g *= 1 - d * I[c][1]; b *= 1 - d * I[c][2];
      }
      const o = (y * w + x) * 4;
      od[o] = r * 255; od[o + 1] = g * 255; od[o + 2] = b * 255; od[o + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
}

export function clearRiso(cache){ cache.riso = null; }
