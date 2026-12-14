// resolution independence.
// P.width × P.height is the design size: what the preview shows and what every
// pixel-valued slider is measured against. Rendering at k × the design size
// (export ×2, ×3, or a small thumbnail with k < 1) goes through scaleParams:
// the canvas grows by k and so does every length measured in pixels, so the
// result is the same picture with more (or fewer) pixels, not a zoomed-out one.
//
// Lengths that are hard-coded inside the engine (blur radii, margins, noise
// wavelengths, speckle radii, ...) read the factor from P._k instead.
// Seeded noise is sampled in design space (coordinates divided by a scaled
// length, or hashed per scaled cell), so ×2 is the same composition, not a
// reshuffled one.

// every param whose unit is a pixel length at design size
export const PX_PARAMS = [
  // source
  'blobSoft',                                   // blur radius
  // halftone
  'cell', 'misreg',
  'cOffX', 'cOffY', 'mOffX', 'mOffY', 'yOffX', 'yOffY', 'kOffX', 'kOffY',
  // grunge (turbulence lives in the halftone sampler)
  'turbAmt', 'turbScale',
  // glass
  'fgWidth', 'fgRefract', 'fgFrost',
  // grain (noise block size)
  'grainSize',
  // screenshot layer
  'shotRadius',
];

// k = output pixels per design pixel. Returns a copy; P is left untouched.
// _k is always set (also for k = 1) so the engine has a single code path.
export function scaleParams(P, k = 1){
  const R = { ...P, _k: k };
  R.width = Math.max(1, Math.round(P.width * k));
  R.height = Math.max(1, Math.round(P.height * k));
  // grain size is a whole number of pixels at design size (as the slider steps)
  R.grainSize = Math.max(1, P.grainSize | 0);
  for(const key of PX_PARAMS) R[key] = R[key] * k;
  return R;
}

// output size for a design size and export scale, without rendering
export function outputSize(P, k){
  return { w: Math.max(1, Math.round(P.width * k)), h: Math.max(1, Math.round(P.height * k)) };
}
