// letterpress: the text pressed into the paper.
//   impression (lpDepth)  the letters sink in: the upper inner wall falls into
//                         shadow, the lower one catches the light (light from above)
//   squeeze (lpSqueeze)   the plate squeezes ink to the edges of each stroke
//   unevenness (lpUneven) ink sits unevenly on uncoated stock: mottle, paper
//                         fibre showing through, tiny voids
// Built as a few transparent layers over the text's bounding box, from the
// text alone (not the picture under it), so they are cached and only
// re-composited when the background changes:
//   dark  black, alpha = shadow       light  white, alpha = highlight
//   ink   the text colour, alpha = coverage; multiplied into light paper for
//         dark inks, laid on top for light inks (off-white on a dark stock)
//   lift  (text printed into the texture) paper colour where ink skipped
// Every length is a share of the canvas's shorter side S and the noise is
// sampled in units of S / 1080, so ×1 and ×4 are the same print.

import { vnoise, hex2rgb } from './random.js';

const lum8 = (r, g, b) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;

// P: scaled params. drawMask(ctx): draws the text in its colours.
// box: the text's bounds in canvas px. mode: 'top' | 'source'.
export function buildLetterpress(P, w, h, box, drawMask, inkHex, paperHex, mode){
  if(!box) return null;
  const S = Math.min(w, h);
  const r1 = 0.0015 * S, r2 = 0.0034 * S, pad = Math.ceil(r2 * 3 + 0.004 * S + 2);
  const bx = Math.max(0, Math.floor(box.x0) - pad), by = Math.max(0, Math.floor(box.y0) - pad);
  const bw = Math.min(w, Math.ceil(box.x1) + pad) - bx, bh = Math.min(h, Math.ceil(box.y1) + pad) - by;
  if(bw <= 0 || bh <= 0) return null;

  const mk = () => { const c = document.createElement('canvas'); c.width = bw; c.height = bh; return c; };
  const mask = mk(), mctx = mask.getContext('2d', { willReadFrequently: true });
  mctx.translate(-bx, -by);
  drawMask(mctx);
  const md = mctx.getImageData(0, 0, bw, bh).data;
  const blurA = r => {
    const c = mk(), x = c.getContext('2d', { willReadFrequently: true });
    x.filter = `blur(${r}px)`;
    x.drawImage(mask, 0, 0);
    const d = x.getImageData(0, 0, bw, bh).data;
    c.width = c.height = 0;
    return d;
  };
  const B1 = blurA(r1), B2 = blurA(r2);
  mask.width = mask.height = 0;

  const depth = P.lpDepth, squeeze = P.lpSqueeze, uneven = P.lpUneven;
  const seed = P.seed + 4211;
  const u = 1080 / S;                         // canvas px -> noise units
  const sh = Math.max(1, Math.round(0.0014 * S)) * bw * 4;
  const N = bw * bh * 4;
  const dark = new ImageData(bw, bh), light = new ImageData(bw, bh), ink = new ImageData(bw, bh);
  const lift = mode === 'source' ? new ImageData(bw, bh) : null;
  const dd = dark.data, ld = light.data, id = ink.data, fd = lift && lift.data;
  const pr = hex2rgb(paperHex);

  const sh2 = Math.max(1, Math.round(0.003 * S)) * bw * 4;
  const [kr, kg, kb] = hex2rgb(inkHex);
  const at = (A, j) => j >= 0 && j < N ? A[j] / 255 : 0;
  for(let y = 0, i = 0; y < bh; y++){
    const v = (by + y + 0.5) * u;
    for(let x = 0; x < bw; x++, i += 4){
      const a = md[i + 3] / 255, b1 = B1[i + 3] / 255, b2 = B2[i + 3] / 255;
      if(a === 0 && b1 === 0 && b2 === 0) continue;
      const uu = (bx + x + 0.5) * u;
      // impression: the slope of the softened mask across the light (from
      // above) gives the walls: a crisp edge and a softer shoulder on the paper
      const slope = (at(B1, i + 3 + sh) - at(B1, i + 3 - sh)) * 0.75
        + (at(B2, i + 3 + sh2) - at(B2, i + 3 - sh2)) * 0.4;
      dd[i + 3] = 255 * Math.min(1, depth * 0.5 * Math.max(0, slope));
      ld[i] = ld[i + 1] = ld[i + 2] = 255;
      ld[i + 3] = 255 * Math.min(1, depth * 0.32 * Math.max(0, -slope));
      if(b1 === 0 && a === 0) continue;
      // ink: mottle, fibre and small round voids lift it; the squeeze keeps
      // the stroke edges solid and pushes a thin halo just past them
      const mot = vnoise(uu / 5, v / 5, seed + 3) * 0.5 + 0.5;
      const mot2 = vnoise(uu / 60, v / 60, seed + 4) * 0.5 + 0.5;
      const fib = vnoise(uu / 6, v / 1.1, seed + 1) * 0.35 + vnoise(uu / 40, v / 3, seed + 2) * 0.15
        + vnoise(uu, v, seed + 5) * 0.12;
      const sv = vnoise(uu / 1.4, v / 1.4, seed + 6) * 0.5 + 0.5;
      const salt = Math.max(0, Math.min(1, (sv - (1 - uneven * 0.16)) * 10)) * 0.75;
      const ring = Math.max(0, a - b2);
      const keep = Math.min(1, ring * 2.5 * squeeze);
      const gap = (uneven * (0.5 * mot * mot + 0.25 * mot2 + 0.45 * Math.max(0, fib)) + salt) * (1 - keep);
      const halo = squeeze * 0.3 * Math.max(0, b1 - a);
      const solid = a > 0.02;
      id[i] = solid ? md[i] : kr; id[i + 1] = solid ? md[i + 1] : kg; id[i + 2] = solid ? md[i + 2] : kb;
      if(mode === 'source'){
        // the ink is already printed (screened): lift it where it skipped,
        // and darken the squeezed edges with more of the same ink
        fd[i] = pr[0]; fd[i + 1] = pr[1]; fd[i + 2] = pr[2];
        fd[i + 3] = 255 * Math.min(1, a * gap * 0.8);
        id[i + 3] = 255 * Math.min(1, squeeze * ring * 0.5 + halo);
      } else {
        id[i + 3] = 255 * Math.max(0, Math.min(1, a * (1 - gap) + halo));
      }
    }
  }
  const toCv = d => { const c = mk(); c.getContext('2d').putImageData(d, 0, 0); return c; };
  // dark inks soak into light paper (multiply); light inks sit on top
  const [ir, ig, ib] = hex2rgb(inkHex);
  const inkOp = lum8(ir, ig, ib) < 0.55 ? 'multiply' : 'source-over';
  return {
    x: bx, y: by,
    layers: [
      { cv: toCv(dark), op: 'source-over' },
      { cv: toCv(light), op: 'source-over' },
      ...(lift ? [{ cv: toCv(lift), op: 'source-over' }] : []),
      { cv: toCv(ink), op: mode === 'source' ? 'multiply' : inkOp },
    ],
  };
}

export function applyLetterpress(ctx, L){
  if(!L) return;
  ctx.save();
  for(const l of L.layers){
    ctx.globalCompositeOperation = l.op;
    ctx.drawImage(l.cv, L.x, L.y);
  }
  ctx.restore();
}

export function freeLetterpress(L){
  if(!L) return;
  for(const l of L.layers) l.cv.width = l.cv.height = 0;
}
