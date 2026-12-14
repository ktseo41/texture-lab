// one-click canvas sizes. w × h is the design size (what the preview shows);
// scale is the export scale the chip selects. The poster previews at about
// 2 megapixels and reaches print size through the export scale:
//   1240 × 1754 ×2 = 2480 × 3508  (A4 at 300 dpi)
//   1240 × 1754 ×3 = 3720 × 5262  (A3 at 318 dpi; A3 at 300 dpi is 3508 × 4961)
export const FORMATS = [
  { id: 'square',   ratio: '1:1',    w: 1080, h: 1080, scale: 1 },
  { id: 'portrait', ratio: '4:5',    w: 1080, h: 1350, scale: 1 },
  { id: 'story',    ratio: '9:16',   w: 1080, h: 1920, scale: 1 },
  { id: 'wide',     ratio: '16:9',   w: 1920, h: 1080, scale: 1 },
  { id: 'link',     ratio: '1.91:1', w: 1200, h: 630,  scale: 1 },
  { id: 'poster',   ratio: 'A4·A3',  w: 1240, h: 1754, scale: 2 },
];

export const EXPORT_SCALES = [1, 2, 3, 4];
// browsers refuse canvases past these (Chrome: 16384 a side, Safari: about 268 MP)
export const MAX_SIDE = 16384;
export const MAX_AREA = 120e6;

const near = (a, b, tol) => Math.abs(a - b) <= tol;

// which on-screen guides fit a size, judged by aspect ratio so a custom
// 2160 × 3840 story still gets story guides
export function guideKind(w, h){
  const r = w / h;
  if(near(r, 9 / 16, 0.01)) return 'story';
  if(near(r, 4 / 5, 0.01) || near(r, 1, 0.01)) return 'feed';
  if(near(Math.max(r, 1 / r), Math.SQRT2, 0.01)) return 'poster';
  return 'generic';
}
