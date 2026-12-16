// make sure the faces a text needs are downloaded before it is drawn.
// Canvas text never waits for a webfont: it draws with whatever is loaded.
// So the setup's faces are registered on first use (fonts.js) and then exactly
// the glyphs the current text needs are loaded (Korean faces come in subsets).

import { registerFace, isBigFace } from './fonts.js';
import { typeset } from './typesets.js';
import { lockupRuns, isLockup } from './lockup.js';
import { textFontSpec } from './text.js';
import { figureRuns } from './figure.js';

// what a big Korean face covers (fonts.js KO_RANGE): Hangul, CJK punctuation
const HANGUL_RE = /[\u1100-\u11ff\u3000-\u303f\u3130-\u318f\ua960-\ua97f\uac00-\ud7ff\uff01-\uff60\uffa0-\uffdc]/g;

// skipBig: small previews leave out large unsplit files (MaruBuri); their
// Hangul draws in a fallback face there. Resolves true when a face was loaded.
export async function ensureFonts(P, { skipBig = false } = {}){
  // a 'type' figure draws the main text into the picture, with the text on or off
  const fig = figureRuns(P);
  if(!P.textOn && !fig.length) return false;
  const set = typeset(P.textFont);
  const big = set.aliases.some(isBigFace);
  await Promise.all(set.aliases.filter(a => !(skipBig && isBigFace(a))).map(registerFace));
  let runs = !P.textOn ? [] : isLockup(P) ? lockupRuns(P) : (P.text ? [{ font: textFontSpec(P, 40), text: P.text }] : []);
  runs = runs.concat(fig);
  if(skipBig && big) runs = runs.map(r => ({ ...r, text: r.text.replace(HANGUL_RE, '') })).filter(r => r.text.trim());
  let fresh = false;
  await Promise.all(runs.map(async r => {
    try{
      if(document.fonts.check(r.font, r.text)) return;
      const faces = await document.fonts.load(r.font, r.text);
      if(faces.length) fresh = true;
    }catch{}
  }));
  return fresh;
}
