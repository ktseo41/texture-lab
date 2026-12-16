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
  // print keepsakes and a header (texture-first looks, 2026-12-15). ×2 is
  // the print size at 600 dpi: ticket 2 × 5 in, bookmark 2 × 6 in; the
  // banner is the X / newsletter header (1500 × 500), ×2 for sharp screens
  { id: 'ticket',   ratio: '2:5',    w: 600,  h: 1500, scale: 2 },
  { id: 'bookmark', ratio: '1:3',    w: 600,  h: 1800, scale: 2 },
  { id: 'banner',   ratio: '3:1',    w: 1500, h: 500,  scale: 2 },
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
  if(near(r, 4 / 5, 0.01) || near(r, 1, 0.01) || near(r, 3 / 4, 0.01)) return 'feed';
  if(near(r, 16 / 9, 0.02)) return 'wide';
  if(r >= 1.85 && r <= 2.05) return 'link';
  if(near(Math.max(r, 1 / r), Math.SQRT2, 0.01)) return 'poster';
  return 'generic';
}

// Where each place covers or crops a picture, as shares of width and height.
// Platforms publish few numbers and the UI shifts with device and caption
// length, so these are the stricter values from Meta ad specs, TikTok's ad
// template and measured guides (researched 2026-12-15). Treat them as a hint.
//   zone: covered area { x, y, w, h, label? }   crop: visible window of ratio w/h
const band = (y, h, label) => ({ x: 0, y, w: 1, h, label });
const sides = (top, bottom, l, r = l) => [
  { x: 0, y: top, w: l, h: 1 - top - bottom },
  { x: 1 - r, y: top, w: r, h: 1 - top - bottom },
];
export const SAFE_ZONES = {
  story: [
    // Instagram / Facebook Stories: 14% top, 20% bottom, 6% sides
    { id: 'igStory', zones: [band(0, .14, 'c.nameClose'), band(.80, .20, 'c.reply'), ...sides(.14, .20, .06)] },
    // Reels: 14 / 35 / 6, plus the like-comment-share column
    { id: 'reels', zones: [band(0, .14, 'c.topBar'), band(.65, .35, 'c.caption'), ...sides(.14, .35, .06),
      { x: .89, y: .40, w: .11, h: .25 }] },
    // TikTok in-feed ad template: 240 / 660 / 120 / 120 px of 1080 × 1920, button column 180 px
    { id: 'tiktok', zones: [band(0, .125, 'c.tabs'), band(.656, .344, 'c.caption'), ...sides(.125, .344, .111),
      { x: .833, y: .44, w: .167, h: .216 }] },
    // YouTube Shorts: 15% top, 25% bottom, buttons on the right
    { id: 'shorts', zones: [band(0, .15, 'c.search'), band(.75, .25, 'c.channel'), ...sides(.15, .25, .044, .044),
      { x: .822, y: .45, w: .178, h: .30 }] },
    // X shows single images uncropped only up to 3:4
    { id: 'x', crop: { r: 3 / 4, label: 'f.x34' } },
  ],
  // Instagram profile grid: every post is a 3:4 center crop (since 2025)
  feed: [{ id: 'igGrid', crop: { r: 3 / 4, label: 'f.grid34' } }],
  // YouTube thumbnail: duration badge bottom right, watch-progress bar along the bottom
  wide: [{ id: 'ytThumb', zones: [{ x: .832, y: .861, w: .168, h: .139, label: 'c.duration' },
    { x: 0, y: .98, w: .832, h: .02 }] }],
  // X cards show link images at 2:1 (KakaoTalk keeps 1.91:1 whole)
  link: [{ id: 'link', crop: { r: 2, label: 'f.link21' } }],
  poster: [{ id: 'print', margin: .05 }],
  generic: [],
};
