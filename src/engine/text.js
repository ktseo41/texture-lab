// the text block — one multi-line block centered at textX / textY.
// Drawn either into the source (screened into dots with everything else) or on
// top of all effects (crisp). Every length here is relative to the canvas
// (size: its shorter side), so the block scales with export size without help
// from scaleParams.
// textLayout other than 'simple' hands the drawing to a template (lockup.js);
// the simple block below is the original behaviour, kept byte-identical.

import { isLockup, drawLockup, drawTitleMask } from './lockup.js';
import { isSetup, typeset, roleFont } from './typesets.js';

// curated fonts; heavy is the original masthead face and stays byte-identical
export const TEXT_FONTS = {
  heavy:   (px) => `800 ${px}px "Pretendard Variable", Pretendard, sans-serif`,
  regular: (px) => `500 ${px}px "Pretendard Variable", Pretendard, sans-serif`,
  serif:   (px) => `700 ${px}px "Noto Serif KR", "Nanum Myeongjo", serif`,
  mono:    (px) => `600 ${px}px "IBM Plex Mono", "Pretendard Variable", Pretendard, monospace`,
};

// the simple block in one of the type setups uses the setup's title face
export function textFontSpec(P, px){
  if(isSetup(P.textFont)){
    const r = typeset(P.textFont).title;
    return roleFont({ ...r, style: 'normal' }, px);
  }
  return (TEXT_FONTS[P.textFont] || TEXT_FONTS.heavy)(px);
}

// canvas letterSpacing is missing in some browsers (older Safari):
// fall back to drawing glyph by glyph with the spacing added by hand
function hasNativeSpacing(ctx){ return 'letterSpacing' in ctx; }

function measure(ctx, s, sp, native){
  if(native || !sp) return ctx.measureText(s).width;
  let wsum = 0;
  for(const ch of s) wsum += ctx.measureText(ch).width + sp;
  return wsum;
}

function fill(ctx, s, x, y, sp, native){
  if(native || !sp){ ctx.fillText(s, x, y); return; }
  for(const ch of s){
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + sp;
  }
}

// greedy wrap: break at spaces; a word wider than the box (e.g. Korean or
// Japanese with no spaces, or a long URL) breaks per character
function wrapParagraph(ctx, para, maxW, sp, native){
  if(!(maxW > 0) || measure(ctx, para, sp, native) <= maxW) return [para];
  const out = [];
  const tokens = para.split(/(\s+)/).filter(s => s.length);
  let line = '';
  for(const tok of tokens){
    const isSpace = /^\s+$/.test(tok);
    if(isSpace){ if(line) line += tok; continue; }
    const cand = line + tok;
    if(measure(ctx, cand, sp, native) <= maxW){ line = cand; continue; }
    if(line.trim()){ out.push(line.replace(/\s+$/, '')); line = ''; }
    if(measure(ctx, tok, sp, native) <= maxW){ line = tok; continue; }
    // the word alone is too wide: break it per character
    for(const ch of Array.from(tok)){
      if(line && measure(ctx, line + ch, sp, native) > maxW){ out.push(line); line = ch; }
      else line += ch;
    }
  }
  if(line.trim() || !out.length) out.push(line.replace(/\s+$/, ''));
  return out;
}

// share of the canvas width kept free on each side when the text has no wrap
// width of its own: a line wider than the rest is shrunk to fit, never cut off
export const FIT_MARGIN = 0.04;

function layoutAt(ctx, P, w, h, px, maxW){
  ctx.font = textFontSpec(P, px);
  const native = hasNativeSpacing(ctx);
  const sp = px * P.textTrack;
  if(native) ctx.letterSpacing = `${sp}px`;
  const lines = [];
  for(const para of String(P.text).split('\n')) lines.push(...wrapParagraph(ctx, para, maxW, sp, native));
  const widths = lines.map(ln => measure(ctx, ln, sp, native));
  return { px, sp, native, lines, widths, blockW: Math.max(...widths) };
}

// lay out the block for a w × h canvas; ctx gets the font/spacing set.
// textSize is a share of the canvas's shorter side, so a 9:16 story and a
// 16:9 slide get the same visual weight. When the widest line is still wider
// than the room it has (the wrap width, or the canvas width minus a margin
// when wrapping is off), the whole block shrinks until it fits; L.fit < 1
// tells the UI that happened.
function layout(ctx, P, w, h){
  const base = P.textSize / 100 * Math.min(w, h);
  const maxW = P.textWrap > 0 ? P.textWrap / 100 * w : 0;
  const room = maxW > 0 ? maxW : w * (1 - 2 * FIT_MARGIN);
  let L = layoutAt(ctx, P, w, h, base, maxW);
  // widths scale with the size, so one step nearly always lands; a re-wrap
  // at the smaller size can only make lines narrower
  for(let i = 0; i < 4 && L.blockW > room && L.blockW > 0; i++){
    L = layoutAt(ctx, P, w, h, L.px * (room / L.blockW) * 0.998, maxW);
  }
  const { px, lines, widths, blockW } = L;
  const lh = px * P.textLine;
  const x0 = P.textX / 100 * w - blockW / 2;
  const y0 = P.textY / 100 * h - (lines.length - 1) * lh / 2;
  const xs = widths.map(lw => P.textAlign === 'center' ? x0 + (blockW - lw) / 2
    : P.textAlign === 'right' ? x0 + blockW - lw : x0);
  return { ...L, xs, lh, x0, y0, fit: base > 0 ? px / base : 1 };
}

// lum: the background's mean brightness (0..1), for the automatic ink;
// part: which part of a template to draw ('all', 'title', 'small')
export function drawText(P, ctx, w, h, lum, part){
  if(!P.textOn) return;
  if(isLockup(P)){ drawLockup(P, ctx, w, h, lum, part); return; }
  if(!P.text) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, P.textAlpha));
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const L = layout(ctx, P, w, h);
  ctx.fillStyle = P.textColor;
  L.lines.forEach((ln, i) => fill(ctx, ln, L.xs[i], L.y0 + i * L.lh, L.sp, L.native));
  if(P.textCursor){
    const n = L.lines.length - 1;
    const ux = L.xs[n] + L.widths[n] + L.px * 0.05, uy = L.y0 + n * L.lh;
    ctx.lineWidth = Math.max(1, L.px * 0.045);
    ctx.strokeStyle = '#111111';
    ctx.strokeText('_', ux, uy);
    ctx.fillStyle = '#f7d500';
    ctx.fillText('_', ux, uy);
  }
  ctx.restore();
}

// the title (or the simple block) in white: the window for textFill 'texture'
export function drawTextMask(P, ctx, w, h){
  if(!P.textOn) return;
  if(isLockup(P)){ drawTitleMask(P, ctx, w, h); return; }
  if(!P.text) return;
  drawText({ ...P, textColor: '#ffffff', textAlpha: 1, textCursor: false }, ctx, w, h);
}

// the block's bounding box in design pixels (for dragging on the stage)
const mctx = document.createElement('canvas').getContext('2d');
let layoutCacheKey = '';
let layoutCacheVal = null;
export function clearTextCache(){ layoutCacheKey = ''; layoutCacheVal = null; }

function measureLayout(P){
  const key = [P.width, P.height, P.textFont, P.textSize, P.textWrap,
    P.textLine, P.textTrack, P.textAlign, P.textX, P.textY, P.text].join('\0');
  if(key === layoutCacheKey) return layoutCacheVal;
  mctx.save();
  const L = layout(mctx, P, P.width, P.height);
  mctx.restore();
  layoutCacheKey = key;
  layoutCacheVal = L;
  return L;
}

// templates are anchored to the page margins: only the simple block is dragged
export function textBox(P){
  if(!P.textOn || !P.text || isLockup(P)) return null;
  const L = measureLayout(P);
  const n = L.lines.length;
  const half = Math.max(L.px, L.lh) * 0.55;
  return { x: L.x0, y: L.y0 - half, w: Math.max(L.blockW, L.px * 0.3), h: (n - 1) * L.lh + half * 2 };
}

// how much the block was shrunk to fit (1 = not at all), for the panel note
export function textFit(P){
  if(!P.textOn || !P.text || isLockup(P)) return 1;
  return measureLayout(P).fit;
}
