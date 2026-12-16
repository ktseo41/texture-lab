// curated colour data: palettes for the source, and riso ink sets.

// Riso ink sets: 2–3 inks that print well together. Hex values are the usual
// screen stand-ins for Riso's own inks (Fluorescent Pink, Blue, Yellow, Orange,
// Federal Blue, Teal, Sunflower, Bright Red, Hunter Green, Burgundy …); "soul"
// pairs two of them with a warm near-black for type.
export const RISO_SETS = {
  fluoro:  { inks: ['#ff48b0', '#0078bf'] },
  sunset:  { inks: ['#ff6c2f', '#3d5588', '#ffb511'] },
  soul:    { inks: ['#e8562a', '#f2b632', '#3b2418'] },
  tealOrange: { inks: ['#00838a', '#ff6c2f'] },
  forest:  { inks: ['#407060', '#bb8b41', '#914e72'] },
  redBlue: { inks: ['#f15060', '#3d5588'] },
};

const inksOf = P => [P.risoInk1, P.risoInk2, P.risoInk3].slice(0, P.risoCount >= 3 ? 3 : 2);

// which set the current inks are (or 'custom')
export function risoSetOf(P){
  const cur = inksOf(P).join(',').toLowerCase();
  for(const [id, s] of Object.entries(RISO_SETS)) if(s.inks.join(',') === cur) return id;
  return 'custom';
}

export function applyRisoSet(P, id){
  const s = RISO_SETS[id];
  if(!s) return P;
  P.risoCount = s.inks.length;
  P.risoInk1 = s.inks[0]; P.risoInk2 = s.inks[1];
  if(s.inks[2]) P.risoInk3 = s.inks[2];
  return P;
}

// Palettes from the art-direction study: a ground (bg), 3–4 colours and a
// text ink. accent: a second ink for the italic line / quote mark.
export const PALETTES = [
  { id: 'chestnut', bg: '#ecdfc4', cols: ['#6b3a20', '#d9822b', '#e8b63c'], ink: '#2a1a12', accent: '#a8452a' },
  { id: 'avocado',  bg: '#e6dec5', cols: ['#6f7a3a', '#c9902e', '#8a4b2a'], ink: '#2d2a1c', accent: '#8a4b2a' },
  { id: 'sunset',   bg: '#f1d9a8', cols: ['#f0a030', '#e05a2a', '#a8322a', '#4a2418'], ink: '#2a140c', accent: '#a8322a' },
  { id: 'tealtan',  bg: '#e8e0cc', cols: ['#1f6f6b', '#ef7d32', '#f2c14e'], ink: '#1c2a2a', accent: '#c4561f' },
  { id: 'bluenote', bg: '#13171e', cols: ['#2f5d8a', '#c8a24a', '#7a2e2a'], ink: '#efe6d2', accent: '#d9b56a' },
  { id: 'riso',     bg: '#f4efe4', cols: ['#ff48b0', '#0078bf', '#ffe800'], ink: '#1d1d1d', accent: '#0078bf' },
  { id: 'bone',     bg: '#ebe7df', cols: ['#b9b1a3', '#6d7f8a', '#c9a690'], ink: '#1e1e1c', accent: '#6d7f8a' },
  { id: 'oxblood',  bg: '#100e0d', cols: ['#5a1e1e', '#b06a4a', '#d9cbb2'], ink: '#e9e1d2', accent: '#d9b8a0' },
];

const lum = h => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
const byLum = cols => [...cols].sort((a, b) => lum(a) - lum(b));

// apply a palette to the current design in one go: the source colours (fitted
// to the source mode), the print stage's paper and inks, and the text ink.
// Returns a new params object; P is left as is.
export function applyPalette(P, id){
  const p = PALETTES.find(x => x.id === id);
  if(!p) return { ...P };
  const Q = { ...P };
  const light = lum(p.bg) > 0.5;
  const dark = light ? p.ink : p.bg;              // a dark ground for the light modes
  const [c1, c2, c3, c4] = p.cols;
  const sorted = byLum(p.cols);
  switch(P.srcMode){
    case 'blobs':
      Object.assign(Q, { srcBg: p.bg, srcC1: c1, srcC2: c2, srcC3: c3 || c1, srcC4: c4 || c1, srcC5: c2 });
      Q.blobColors = Math.min(5, p.cols.length);
      break;
    case 'linear':
      // the gradient runs colour 2 -> colour 1 -> background
      Object.assign(Q, { srcBg: p.bg, srcC1: c2, srcC2: c1, srcC3: c3 || c1 });
      break;
    case 'streaks':
      // a dark ground, a light rim, a coloured body, a warm flare where lights meet
      Object.assign(Q, { srcBg: dark, srcC1: light ? p.bg : p.ink, srcC2: sorted[Math.floor(sorted.length / 2)], srcC3: c2 });
      break;
    case 'glow':
      Object.assign(Q, { srcBg: dark, srcC1: sorted[sorted.length - 1], srcC2: c2, srcC3: c1 });
      break;
    case 'figure':
      // flat shapes in the palette's strongest colours on its ground
      Object.assign(Q, { srcBg: p.bg, srcC1: c1, srcC2: c2 || c1, srcC3: c3 || c1 });
      break;
    default: break;                               // an uploaded image keeps its colours
  }
  if(P.htOn){
    if(P.printMode === 'riso'){
      // the two or three most different colours become the inks
      const inks = p.cols.length > 3 ? [c1, c3, c4] : p.cols;
      Q.risoCount = Math.min(3, inks.length);
      Q.risoInk1 = inks[0]; Q.risoInk2 = inks[1]; if(inks[2]) Q.risoInk3 = inks[2];
      Q.paper = light ? p.bg : '#f3ede1';
    } else {
      // CMYK inks stay process colours (the separation depends on them);
      // the paper and the black take the palette's warmth
      if(light){ Q.paper = p.bg; Q.kInk = p.ink; }
    }
  }
  // the text ink: the palette's own, chosen for its ground. The light and
  // glow modes put a light palette on a dark ground, so there the text takes
  // the palette's light colour instead (and a dark palette on a light ground
  // the other way round). An uploaded image keeps the palette's ink
  // a texture window (figure or title) sits on plain paper: a light
  // palette's ground becomes that paper, and the type is read against it.
  // A shape painted in takes the palette's ink, or its ground on a dark source
  const over = P.srcMode !== 'figure' && P.srcMode !== 'image' && P.figMode && P.figMode !== 'off';
  const windowed = (over && P.figMode === 'mask') || (P.textOn && P.textFill === 'texture');
  if(windowed && light) Q.figBg = p.bg;
  if(over && P.figMode === 'paint'){
    Q.figInk = lum(Q.srcBg) < 0.45 ? (light ? p.bg : p.ink) : p.ink;
    Q.figInk2 = p.accent;
  }
  let ink = p.ink;
  if(P.srcMode !== 'image'){
    const darkGround = lum(windowed ? Q.figBg : Q.srcBg) < 0.45;
    if(darkGround === (lum(p.ink) < 0.5)) ink = p.bg;
  }
  Q.textInkAuto = false;
  Q.textColor = ink;
  Q.textAccentOn = true;
  Q.textAccent = p.accent;
  return Q;
}
