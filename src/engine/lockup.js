// text layout templates ("글자 틀"): one structured lockup with named slots.
//
// Slots (params, all strings, empty = left out and the layout closes up):
//   textTop / textTopR    top line, left and right part (small letterspaced caps)
//   text                  the main text: title, headline or the quote itself
//   textSub               secondary line: artist, credit, subhead (the italic)
//   textBody              body copy: details, blurb (may run in two columns)
//   textFoot / textFootR  bottom line, left and right part
//
// A template is data (below), read by one layout routine. Every length is a
// share of the canvas's shorter side S, so 4:5, 9:16, 16:9 and the A poster
// all get the same visual weight, and export ×k scales the lockup exactly.
//
//   margin            page margin on all four sides (× S); tall canvases (9:16)
//                     push the top and bottom further in, past the story UI
//   align             'left' | 'center'
//   head              the top line: { role, size, rule: gap below (× S) | 0, alpha }
//   foot              bottom elements listed bottom-up, each placed above the one
//                     before with `gap` (× S) between them:
//                       row:  { left, right, role, size, rightRole, rightSize,
//                               inline (right part follows the left one),
//                               lead (a short rule before the text, × S) }
//                       rule: { rule: true, between: only when there is
//                               something on both sides }
//                       cols: { cols: slot, role, size } (lines split over two columns)
//   main              { at: 0 top … 1 bottom of the free room between head and
//                       foot, gapHead, gapFoot (× S), items: [...] }
//                     item: { slot, role, size (× S), gap (× S, space above),
//                             fit (shrink to the width), wrap (share of the width),
//                             mark (hang a quote mark above), accent, alpha, hang }
//                       or { orn: 'rule', width, gap } (a short ornamental rule)
// Rules and the quote mark are ornaments: textOrn switches them off.

import { typeset, roleFont, roleOf } from './typesets.js';
import { vnoise } from './random.js';

export const LOCKUPS = {
  // record sleeve: series line and rule on top, title low on the left with the
  // artist in italic under it, format and a note on the bottom line
  album: {
    margin: 0.075, align: 'left',
    head: { role: 'label', size: 0.0205, rule: 0.019 },
    foot: [
      { left: 'textFoot', right: 'textFootR', role: 'label', size: 0.0205, rightRole: 'small', rightSize: 0.026, alpha: 0.85 },
    ],
    main: { at: 1, gapHead: 0.08, gapFoot: 0.075, items: [
      { slot: 'text', role: 'title', size: 0.19, fit: true, hang: 0.03 },
      { slot: 'textSub', role: 'sub', size: 0.044, gap: 0.022, accent: true },
      { slot: 'textBody', role: 'small', size: 0.026, gap: 0.03, wrap: 0.7, alpha: 0.85 },
    ] },
  },
  // gig poster: a big headline from the top, a subhead, and the facts at the
  // bottom: date and time large, a rule, details in two columns
  poster: {
    margin: 0.065, align: 'left',
    head: { role: 'label', size: 0.021, rule: 0 },
    foot: [
      { cols: 'textBody', role: 'small', size: 0.0255, alpha: 0.9 },
      { rule: true, between: true, gap: 0.022, alpha: 0.75 },
      { left: 'textFoot', right: 'textFootR', role: 'num', size: 0.062, gap: 0.024 },
    ],
    main: { at: 0, gapHead: 0.045, gapFoot: 0.06, items: [
      { slot: 'text', role: 'title', size: 0.30, fit: true, hang: 0.025 },
      { slot: 'textSub', role: 'quote', size: 0.043, gap: 0.05, accent: true },
    ] },
  },
  // quote card: small top line, the quote large in the middle with a hung
  // quote mark, attribution on the bottom line after a short rule
  quote: {
    margin: 0.09, align: 'left',
    head: { role: 'label', size: 0.02, rule: 0, alpha: 0.8 },
    foot: [
      { left: 'textFoot', right: 'textFootR', role: 'small', size: 0.027, rightRole: 'num', inline: true, lead: 0.05, rightAlpha: 0.6 },
    ],
    main: { at: 0.42, gapHead: 0.08, gapFoot: 0.08, items: [
      { slot: 'text', role: 'quote', size: 0.07, wrap: 1, mark: true },
      { slot: 'textSub', role: 'sub', size: 0.032, gap: 0.04, accent: true, alpha: 0.9 },
      { slot: 'textBody', role: 'small', size: 0.026, gap: 0.03, wrap: 0.8, alpha: 0.85 },
    ] },
  },
  // book / editorial cover: centred. Series line and rule on top, the title
  // above the middle, a short rule, the author in italic, a short blurb low
  cover: {
    margin: 0.08, align: 'center',
    head: { role: 'label', size: 0.02, rule: 0.019 },
    foot: [
      { left: 'textFoot', right: 'textFootR', role: 'label', size: 0.02, alpha: 0.85 },
    ],
    main: { at: 0.38, gapHead: 0.08, gapFoot: 0.08, items: [
      { slot: 'text', role: 'title', size: 0.15, fit: true },
      { orn: 'rule', width: 0.06, gap: 0.045 },
      { slot: 'textSub', role: 'sub', size: 0.042, gap: 0.045, accent: true },
      { slot: 'textBody', role: 'small', size: 0.024, gap: 0.06, wrap: 0.6, alpha: 0.85 },
    ] },
  },
  // ---- grid templates (poster study, 2026-12) ----
  // Drawn from Swiss and Japanese posters (Müller-Brockmann, Montreal 1976,
  // Tokyo 1964): two sizes only. The title is set to fill the measure edge to
  // edge; every other line is one small size, readable on a phone, bold for
  // the first line of a column and regular after it. Lines hang from one
  // flush-left axis and a second column at the middle; no ornaments.
  //   kind 'grid', margin (× S), z: the small size (× S), gutter (× S)
  //   title { at: 'top' | 'bottom', oneLine: the title's lines run on as one,
  //           max: the most of the canvas height it may take }
  //   top / foot: columns at the top / bottom edge, [{ col: 0 | 1, lines: [slot …] }]
  //   under: a line right under the title, set flush right ({ slot })
  //   band: the title and the foot sit on a solid band of paper across the
  //         bottom, the picture above it (Tokyo 1964, Expo 67)
  // Info at the top: the facts in two columns, the title filling the bottom
  swiss: {
    kind: 'grid', margin: 0.045, z: 0.03, gutter: 0.03,
    title: { at: 'bottom' },
    top: [{ col: 0, lines: ['textTop', 'textSub'] }, { col: 1, lines: ['textTopR', 'textBody'] }],
    foot: [{ col: 0, lines: ['textFoot'] }, { col: 1, lines: ['textFootR'] }],
  },
  // a word as the picture: the title across the top, a line flush right under
  // it, the facts at the bottom
  masthead: {
    kind: 'grid', margin: 0.04, z: 0.03, gutter: 0.03,
    title: { at: 'top' },
    under: { slot: 'textSub' },
    foot: [{ col: 0, lines: ['textFoot', 'textBody'] }, { col: 1, lines: ['textFootR'] }],
  },
  // a band of paper across the bottom holds the title and the facts
  band: {
    kind: 'grid', margin: 0.045, z: 0.03, gutter: 0.03,
    title: { at: 'bottom', oneLine: true, max: 0.2 }, band: true,
    top: [{ col: 0, lines: ['textTop'] }, { col: 1, lines: ['textTopR'] }],
    foot: [{ col: 0, lines: ['textSub'] }, { col: 1, lines: ['textFoot', 'textFootR'] }],
  },
  // adaptive grid (2026-12-16): shared alignment rails across 4:5, 1:1, 9:16,
  // 2:5, 1:3 and 3:1 (Gerstner rails, Zalando extreme margins, 2-zone wide split)
  adaptive: {
    kind: 'grid', adaptive: true, margin: 0.065, z: 0.032, gutter: 0.0325,
    title: { at: 'bottom' },
    top: [{ col: 0, lines: ['textTop'] }, { col: 1, lines: ['textTopR'] }],
    foot: [{ col: 0, lines: ['textSub'] }, { col: 1, lines: ['textFoot', 'textFootR'] }],
  },
};

export const LAYOUT_IDS = ['simple', 'album', 'poster', 'quote', 'cover', 'swiss', 'masthead', 'band', 'adaptive'];
export const SLOT_KEYS = ['textTop', 'textTopR', 'text', 'textSub', 'textBody', 'textFoot', 'textFootR'];

// the slots a layout reads (simple: only the one block)
export function layoutSlots(id){
  const T = LOCKUPS[id];
  if(!T) return ['text'];
  if(T.kind === 'grid'){
    const g = new Set(['text']);
    for(const c of [...(T.top || []), ...(T.foot || [])]) for(const k of c.lines) g.add(k);
    if(T.under) g.add(T.under.slot);
    return SLOT_KEYS.filter(k => g.has(k));
  }
  const s = new Set(['textTop', 'textTopR']);
  for(const it of T.main.items) if(it.slot) s.add(it.slot);
  for(const f of T.foot){ if(f.left) s.add(f.left); if(f.right) s.add(f.right); if(f.cols) s.add(f.cols); }
  return SLOT_KEYS.filter(k => s.has(k));
}

export function isLockup(P){ return !!LOCKUPS[P.textLayout]; }

// where each part of the text is drawn: src (into the source: 'all' | 'title'),
// top (crisp over every effect: 'all' | 'small') and mask (the title is a
// window onto the texture). The defaults (solid fill, source or top) give the
// original two cases unchanged.
export function textParts(P){
  if(!P.textOn || !(P.text || isLockup(P))) return { src: null, top: null, mask: false };
  const lock = isLockup(P);
  if(P.textFill === 'texture' && !(lock && P.textKnock && isGrid(P))) return { src: null, top: lock ? 'small' : null, mask: true };
  if(P.textPlace === 'split' && lock) return { src: 'title', top: 'small', mask: false };
  if(P.textPlace === 'top') return { src: null, top: 'all', mask: false };
  return { src: 'all', top: null, mask: false };
}
// which ops a part draws: the title (with its band or cut-out) or the rest
const inPart = (o, part) => !part || part === 'all' ? true : part === 'title' ? !!o.title : !o.title;
// the grid layouts (swiss, masthead, band): the only ones with knockout, bleed,
// overprint and ink spread
export function isGrid(P){ return LOCKUPS[P.textLayout]?.kind === 'grid'; }

// tall canvases (9:16): keep the lines out of the story UI at top and bottom
const TALL_TOP = 0.1, TALL_BOT = 0.12;
// rough font metrics in em: where the tops of capitals / Hangul and the
// bottoms of descenders sit relative to the baseline
const ASC = 0.74, DESC = 0.24, CAP = 0.72;

const CAPS_OK = typeof CanvasRenderingContext2D !== 'undefined'
  && 'fontVariantCaps' in CanvasRenderingContext2D.prototype;

// warm ink by the background's brightness (0..1)
export function autoInk(lum){ return lum < 0.5 ? '#f2e9d8' : '#2b1f18'; }

export function lockupInk(P, lum){
  const ink = P.textInkAuto ? autoInk(lum == null ? 0.5 : lum) : P.textColor;
  const accent = P.textAccentOn ? P.textAccent : ink;
  return { ink, accent };
}

/* ---- measuring and drawing one run in a role ---- */
function setRole(ctx, r, px){
  const sc = r.sc && CAPS_OK;
  const fpx = sc ? px * 1.45 : px;
  ctx.font = roleFont(r, fpx);
  if(CAPS_OK) ctx.fontVariantCaps = sc ? r.sc : 'normal';
  if('fontKerning' in ctx) ctx.fontKerning = 'normal';
  const sp = r.tr * fpx;
  const native = 'letterSpacing' in ctx;
  if(native) ctx.letterSpacing = `${sp}px`;
  return { sp, native };
}
const caseOf = (r, s) => (r.up || (r.sc && !CAPS_OK)) ? s.toUpperCase() : s;

// visible width: tracking between glyphs, none after the last one
function runWidth(ctx, r, s, px){
  const { sp, native } = setRole(ctx, r, px);
  s = caseOf(r, s);
  if(!s) return 0;
  if(native) return ctx.measureText(s).width - sp;
  let wsum = 0;
  for(const ch of s) wsum += ctx.measureText(ch).width + sp;
  return wsum - sp;
}

function drawRun(ctx, op){
  const { sp, native } = setRole(ctx, op.r, op.px);
  const s = caseOf(op.r, op.s);
  ctx.fillStyle = op.color;
  ctx.globalAlpha = op.alpha;
  if(native || !sp){ ctx.fillText(s, op.x, op.y); return; }
  let x = op.x;
  for(const ch of s){ ctx.fillText(ch, x, op.y); x += ctx.measureText(ch).width + sp; }
}

// greedy wrap at spaces; runs without spaces (Korean, Japanese) break per character
function wrapLine(ctx, r, para, px, maxW){
  if(!(maxW > 0) || runWidth(ctx, r, para, px) <= maxW) return [para];
  const out = [];
  let line = '';
  for(const tok of para.split(/(\s+)/).filter(x => x.length)){
    if(/^\s+$/.test(tok)){ if(line) line += tok; continue; }
    const cand = line + tok;
    if(runWidth(ctx, r, cand, px) <= maxW){ line = cand; continue; }
    if(line.trim()){ out.push(line.replace(/\s+$/, '')); line = ''; }
    if(runWidth(ctx, r, tok, px) <= maxW){ line = tok; continue; }
    for(const ch of Array.from(tok)){
      if(line && runWidth(ctx, r, line + ch, px) > maxW){ out.push(line); line = ch; }
      else line += ch;
    }
  }
  if(line.trim() || !out.length) out.push(line.replace(/\s+$/, ''));
  return out;
}

const lines = s => String(s || '').split('\n');
const filled = s => String(s || '').trim().length > 0;

/* ---- layout: returns draw ops in canvas pixels ----
   ops: { t:'text', s, x, y (baseline), px, r, color, alpha }
        { t:'rule', x0, x1, y, th, color, alpha } */
export function layoutLockup(ctx, P, w, h, lum){
  const T = LOCKUPS[P.textLayout];
  if(!T) return { ops: [], box: null };
  if(T.kind === 'grid') return layoutGrid(ctx, P, w, h, lum, T);
  const set = typeset(P.textFont);
  const S = Math.min(w, h);
  const m = T.margin * S;
  const tall = h / w > 1.5;
  const top = tall ? Math.max(m, h * TALL_TOP) : m;
  const bot = h - (tall ? Math.max(m, h * TALL_BOT) : m);
  const left = m, right = w - m, cw = right - left;
  const center = T.align === 'center';
  const orn = P.textOrn;
  const { ink, accent } = lockupInk(P, lum);
  const A = Math.max(0, Math.min(1, P.textAlpha));
  const th = Math.max(0.0014 * S, 0.5 * Math.min(1, S / 400));   // hairline
  const ops = [];
  const text = (s, x, y, px, r, color, alpha = 1) => ops.push({ t: 'text', s, x, y, px, r, color, alpha: alpha * A });
  const rule = (x0, x1, y, alpha = 1, t = th) => ops.push({ t: 'rule', x0, x1, y, th: t, color: ink, alpha: alpha * A });

  // one line with a left and a right part, shrunk together if they would meet
  function pairRow(L, R, rl, rr, pxl, pxr, y, alpha = 1, alphaR = alpha){
    let wl = L ? runWidth(ctx, rl, L, pxl) : 0, wr = R ? runWidth(ctx, rr, R, pxr) : 0;
    const gap = 0.04 * S;
    const need = wl + wr + (L && R ? gap : 0);
    if(need > cw){ const f = cw / need; pxl *= f; pxr *= f; wl *= f; wr *= f; }
    if(L && R){
      text(L, left, y, pxl, rl, ink, alpha);
      text(R, right - wr, y, pxr, rr, ink, alphaR);
    } else if(L || R){
      const s = L || R, r = L ? rl : rr, px = L ? pxl : pxr, wd = L ? wl : wr;
      const x = center ? w / 2 - wd / 2 : L ? left : right - wd;
      text(s, x, y, px, r, ink, L ? alpha : alphaR);
    }
    return Math.max(L ? pxl : 0, R ? pxr : 0);
  }

  // ---- head ----
  let headBottom = top, hasHead = false;
  {
    const H = T.head, L = filled(P.textTop) ? P.textTop.trim() : '', R = filled(P.textTopR) ? P.textTopR.trim() : '';
    if(L || R){
      hasHead = true;
      const r = set[H.role], px = H.size * S * r.scale;
      const y = top + CAP * px;
      pairRow(L, R, r, r, px, px, y, H.alpha || 1);
      headBottom = y + DESC * px;
      if(H.rule && orn){
        const ry = y + H.rule * S;
        rule(left, right, ry, 0.55);
        headBottom = ry;
      }
    }
  }

  // ---- foot (bottom-up) ----
  let cursor = bot, footTop = bot, hasFoot = false, prevTop = null;
  const els = T.foot.filter(f => f.rule ? orn : f.cols ? filled(P[f.cols]) : (filled(P[f.left]) || filled(P[f.right])));
  els.forEach((f, i) => {
    if(f.rule && f.between && (i === 0 || i === els.length - 1)) return;
    if(prevTop !== null) cursor = prevTop - (f.gap || 0) * S;
    if(f.rule){
      rule(left, right, cursor, f.alpha || 1);
      prevTop = cursor - th;
    } else if(f.cols){
      const r = set[f.role];
      let px = f.size * S * r.scale;
      const ls = lines(P[f.cols]).map(s => s.trim());
      while(ls.length && !ls[ls.length - 1]) ls.pop();
      const n = Math.ceil(ls.length / 2);
      const cols = ls.length > 1 ? [ls.slice(0, n), ls.slice(n)] : [ls];
      const colGap = 0.04 * S;
      const colW = cols.length > 1 ? (cw - colGap) / 2 : cw;
      const maxW = Math.max(...ls.map(s => runWidth(ctx, r, s, px)));
      if(maxW > colW) px *= colW / maxW;
      const lh = px * r.lh;
      const colX = [left, left + colW + colGap];
      cols.forEach((col, c) => col.forEach((s, j) => {
        if(!s) return;
        const y = cursor - (n - 1 - j) * lh;
        const x = center && cols.length === 1 ? w / 2 - runWidth(ctx, r, s, px) / 2 : colX[c];
        text(s, x, y, px, r, ink, f.alpha || 1);
      }));
      prevTop = cursor - (n - 1) * lh - ASC * px;
    } else {
      const L = filled(P[f.left]) ? P[f.left].trim() : '', R = filled(P[f.right]) ? P[f.right].trim() : '';
      const rl = set[f.role], rr = set[f.rightRole || f.role];
      const pxl = f.size * S * rl.scale, pxr = (f.rightSize || f.size) * S * rr.scale;
      if(f.inline){
        let x = left;
        if(f.lead && orn && L){
          rule(x, x + f.lead * S, cursor - 0.36 * pxl, 0.8);
          x += f.lead * S + 0.02 * S;
        }
        if(L){ text(L, x, cursor, pxl, rl, ink, f.alpha || 1); x += runWidth(ctx, rl, L, pxl) + 0.016 * S; }
        if(R) text(R, x, cursor, pxr * 0.95, rr, ink, f.rightAlpha || 1);
      } else {
        pairRow(L, R, rl, rr, pxl, pxr, cursor, f.alpha || 1, f.rightAlpha || f.alpha || 1);
      }
      prevTop = cursor - CAP * Math.max(L ? pxl : 0, R ? pxr : 0);
    }
    hasFoot = true;
    footTop = prevTop;
  });

  // ---- main block ----
  const M = T.main;
  const sc = P.textScale;
  const free0 = hasHead ? headBottom + M.gapHead * S : top;
  const free1 = hasFoot ? footTop - M.gapFoot * S : bot;
  const freeH = Math.max(1, free1 - free0);
  const titleRole = set.title;

  // measure every item at a given scale f; returns blocks with their heights
  function build(f){
    const out = [];
    for(const it of M.items){
      if(it.orn){
        if(orn) out.push({ orn: it, gap: it.gap * S * f, h: th });
        continue;
      }
      if(!filled(P[it.slot])) continue;
      const r = set[it.role];
      let px = it.size * S * r.scale * f;
      const maxW = it.wrap ? cw * it.wrap : cw;
      let ls = lines(P[it.slot]).map(s => s.replace(/\s+$/, ''));
      while(ls.length && !ls[ls.length - 1].trim()) ls.pop();
      if(it.wrap) ls = ls.flatMap(p => wrapLine(ctx, r, p, px, maxW));
      let widths = ls.map(s => runWidth(ctx, r, s, px));
      const wmax = Math.max(...widths);
      if(wmax > maxW && (it.fit || it.wrap)){
        const k = maxW / wmax;
        px *= k; widths = widths.map(x => x * k);
      }
      const lh = px * r.lh;
      let hh = ASC * px + (ls.length - 1) * lh + DESC * px;
      let mark = null;
      if(it.mark && orn){
        const q = 0.12 * S * f;
        mark = { q, g: 0.012 * S * f };
        hh += 0.34 * q + mark.g;
      }
      out.push({ it, r, px, lh, ls, widths, h: hh, gap: (out.length ? (it.gap || 0) * S * f : 0), mark });
    }
    if(out.length) out[0].gap = 0;
    const total = out.reduce((a, b) => a + b.gap + b.h, 0);
    return { out, total };
  }
  let B = build(sc);
  if(B.total > freeH) B = build(sc * freeH / B.total * 0.995);
  let y = free0 + (freeH - B.total) * M.at;
  for(const b of B.out){
    y += b.gap;
    if(b.orn){
      const half = b.orn.width * S / 2;
      const cx = center ? w / 2 : left + half;
      rule(cx - half, cx + half, y, 0.8);
      y += b.h;
      continue;
    }
    if(b.mark){
      const yb = y + 0.72 * b.mark.q;
      const mx = left - (center ? 0 : 0.006 * S);
      const mr = { ...titleRole, tr: 0, up: false, sc: null };
      const mw = runWidth(ctx, mr, '“', b.mark.q);
      text('“', center ? w / 2 - mw / 2 : mx, yb, b.mark.q, mr, accent);
      y += 0.34 * b.mark.q + b.mark.g;
    }
    const color = b.it.accent ? accent : ink;
    const hang = b.it.hang && !center ? b.px * b.it.hang : 0;
    b.ls.forEach((s, i) => {
      if(!s.trim()) return;
      const by = y + ASC * b.px + i * b.lh;
      const x = center ? w / 2 - b.widths[i] / 2 : left - hang;
      text(s, x, by, b.px, b.r, color, b.it.alpha || 1);
      if(b.it.slot === 'text') ops[ops.length - 1].title = true;
    });
    y += b.h;
  }

  // bounding box of everything drawn (for the letterpress layer)
  return { ops, box: opsBox(ctx, ops, w, h), ink, accent };
}

// bounding box of everything drawn (for the letterpress layer)
function opsBox(ctx, ops, w, h){
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for(const o of ops){
    if(o.t === 'rule'){ x0 = Math.min(x0, o.x0); x1 = Math.max(x1, o.x1); y0 = Math.min(y0, o.y - o.th); y1 = Math.max(y1, o.y + o.th); }
    else { x0 = Math.min(x0, o.x - o.px * 0.2); x1 = Math.max(x1, o.x + o.px * 0.2 + runWidth(ctx, o.r, o.s, o.px)); y0 = Math.min(y0, o.y - o.px); y1 = Math.max(y1, o.y + o.px * 0.4); }
  }
  return ops.length ? { x0, y0, x1, y1 } : null;
}

/* ---- grid templates ---- */
const hexLum = hex => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if(!m) return 0.5;
  const n = parseInt(m[1], 16);
  return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
};

// ink extents of a run: left of the origin, right of it, above and below the baseline
function inkBox(ctx, r, s, px){
  setRole(ctx, r, px);
  const m = ctx.measureText(caseOf(r, s));
  return { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight,
    a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent };
}

// marks that hang outside the measure: opening ones into the left margin,
// closing ones past the right edge of the title (optical margin)
const OPEN_RE = /^[“‘"'「『(\[《〈]+/u, CLOSE_RE = /[”’"'」』)\]》〉.,]+$/u;
function hangSplit(s){
  const a = (s.match(OPEN_RE) || [''])[0];
  const rest = s.slice(a.length);
  const z = rest.length > 1 ? (rest.match(CLOSE_RE) || [''])[0] : '';
  return { lead: a, core: rest.slice(0, rest.length - z.length) || rest, trail: z };
}
function advance(ctx, r, s, px){
  if(!s) return 0;
  const { sp, native } = setRole(ctx, r, px);
  s = caseOf(r, s);
  if(native) return ctx.measureText(s).width;
  let wsum = 0;
  for(const ch of s) wsum += ctx.measureText(ch).width + sp;
  return wsum;
}
// wrapped lines of even length: the narrowest measure that keeps the line count
function wrapBalanced(ctx, r, para, px, maxW){
  const L = wrapLine(ctx, r, para, px, maxW);
  if(L.length < 2) return L;
  let lo = maxW * 0.45, hi = maxW;
  for(let i = 0; i < 9; i++){
    const mid = (lo + hi) / 2;
    if(wrapLine(ctx, r, para, px, mid).length <= L.length) hi = mid; else lo = mid;
  }
  return wrapLine(ctx, r, para, px, hi);
}
const mergeCols = (a, b) => [0, 1].map(col => ({ col,
  lines: [...a.filter(c => c.col === col), ...b.filter(c => c.col === col)].flatMap(c => c.lines) }))
  .filter(c => c.lines.length);

// relative luminance (WCAG) of #rrggbb and of 0..255 rgb
const relLum = (r, g, b) => {
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const hexRel = hex => { const n = parseInt(String(hex).slice(1), 16) || 0; return relLum(n >> 16 & 255, n >> 8 & 255, n & 255); };
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
// the background under a box, as the luminance at its darkest and lightest tenth
function bgUnder(ctx, x0, y0, x1, y1){
  const cv = ctx.canvas;
  if(!cv || !cv.width) return null;
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
  x1 = Math.min(cv.width, Math.ceil(x1)); y1 = Math.min(cv.height, Math.ceil(y1));
  if(x1 - x0 < 2 || y1 - y0 < 2) return null;
  let d;
  try{ d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data; }catch{ return null; }
  const step = Math.max(1, Math.floor(Math.sqrt((x1 - x0) * (y1 - y0) / 1500))) * 4;
  const v = [];
  for(let i = 0; i < d.length; i += step) if(d[i + 3] > 0) v.push(relLum(d[i], d[i + 1], d[i + 2]));
  if(v.length < 8) return null;
  v.sort((a, b) => a - b);
  return { lo: v[Math.floor(v.length * 0.1)], hi: v[Math.floor(v.length * 0.9)] };
}
// worst contrast of an ink over that background
const worst = (hex, bg) => { const L = hexRel(hex); return Math.min(ratio(L, bg.lo), ratio(L, bg.hi)); };
// the least contrast a small line may have (WCAG ratio); text printed into the
// picture gets more margin, since the print stage shifts its colours
export const GUARD_MIN = 3, GUARD_PRINT = 4.5;

// shared per-format metrics for the adaptive layout and its arch figure
// (independent of P.textOn so the figure stays fixed when text turns on)
export function adaptiveMetrics(w, h, P){
  const S = Math.min(w, h);
  const ar = w / h;
  const narrow = ar <= 0.5;
  const wide = ar >= 1.5;
  const extreme = narrow || ar >= 2.0;
  const m = (extreme ? 0.10 : 0.065) * S;
  const gut = m * 0.5;
  const top = m, bot = h - m;
  const z = Math.min(0.055 * S, Math.max(0.032 * S, 0.018 * Math.max(w, h)));
  const figSz = P && P.figSize > 0 ? P.figSize : 70;
  if(wide){
    const archW = Math.min(0.38 * w, Math.max(0.16 * w, w * 0.24 * (figSz / 70)));
    const arch = { x: m, y: top, fw: archW, fh: bot - top };
    const left = m + archW + m;
    const right = w - m;
    return { S, ar, narrow, wide, extreme, m, gut, top, bot, z, left, right, cw: right - left, arch };
  }
  const left = m, right = w - m, cw = right - left;
  const fw = cw * Math.min(1, figSz / 70);
  const ax = (w - fw) / 2;
  let y0f, y1f;
  if(ar >= 0.95){ y0f = 0.12; y1f = 0.595; }
  else if(ar >= 0.72){ y0f = 0.11; y1f = 0.62; }
  else if(ar > 0.50){ y0f = 0.08; y1f = 0.64; }
  else if(ar >= 0.37){ y0f = 0.09; y1f = 0.60; }
  else { y0f = 0.08; y1f = 0.62; }
  const ay0 = Math.max(top + z + 0.35 * m, y0f * h);
  const ay1 = y1f * h;
  const arch = { x: ax, y: ay0, fw, fh: Math.max(1, ay1 - ay0) };
  return { S, ar, narrow, wide, extreme, m, gut, top, bot, z, left, right, cw, arch };
}

function layoutAdaptive(ctx, P, w, h, lum, T){
  const set = typeset(P.textFont);
  const G = adaptiveMetrics(w, h, P);
  const { m, gut, top, bot, z, left, right, cw, narrow, wide, arch } = G;
  const colW = (cw - gut) / 2;
  const colX = [left, left + colW + gut];
  const rB = roleOf(set, 'infoB'), rR = roleOf(set, 'info');
  const { ink, accent } = lockupInk(P, lum);
  const A = Math.max(0, Math.min(1, P.textAlpha));
  const ops = [], under = [];
  const text = (s, x, y, px, r, color, small) => ops.push({ t: 'text', s, x, y, px, r, color, alpha: A, small });
  const headY = top + CAP * z;
  const lhz = z * Math.min(rR.lh || 1.25, 1.35);
  const blocks = [];

  // top metadata pair: flush-left and flush-right on one baseline
  const topL = filled(P.textTop) ? P.textTop.trim() : '';
  const topR = filled(P.textTopR) ? P.textTopR.trim() : '';
  let topEnd = top;
  if(topL || topR){
    let pxl = z, pxr = z;
    let wl = topL ? runWidth(ctx, rB, topL, pxl) : 0;
    let wr = topR ? runWidth(ctx, rB, topR, pxr) : 0;
    const minGap = gut;
    const need = wl + wr + (topL && topR ? minGap : 0);
    if(need > cw){ const f = cw / need; pxl *= f; pxr *= f; wl *= f; wr *= f; }
    if(topL){
      text(topL, left, headY, pxl, rB, ink, true);
      blocks.push({ x0: left, x1: left + wl, y0: headY - CAP * pxl, y1: headY + DESC * pxl, ops: [ops[ops.length - 1]] });
    }
    if(topR){
      text(topR, right - wr, headY, pxr, rB, ink, true);
      blocks.push({ x0: right - wr, x1: right, y0: headY - CAP * pxr, y1: headY + DESC * pxr, ops: [ops[ops.length - 1]] });
    }
    topEnd = headY + DESC * Math.max(pxl, pxr);
  }

  // bottom metadata: 1 col stacked flush-left on narrow ratios, 2 cols top-aligned otherwise
  const footCols = narrow
    ? [{ col: 0, wide: true, lines: ['textSub', 'textFoot', 'textFootR'] }]
    : (T.foot || []);
  function colLines(c){
    const out = [];
    let first = true;
    const maxW = c.wide ? cw : colW;
    for(const k of c.lines){
      if(!filled(P[k])) continue;
      for(const para of lines(P[k])){
        const r = first ? rB : rR;
        if(!para.trim()){ if(out.length) out.push(null); continue; }
        for(const l of wrapBalanced(ctx, r, para.trim(), z, maxW)) out.push({ s: l, r });
        first = false;
      }
    }
    while(out.length && !out[out.length - 1]) out.pop();
    return out;
  }
  const footData = footCols.map(c => ({ c, ls: colLines(c) })).filter(d => d.ls.length);
  const footMaxN = footData.reduce((a, d) => Math.max(a, d.ls.length), 0);
  let footTop = bot;
  if(footMaxN > 0){
    const startY = bot - (footMaxN - 1) * lhz;
    footTop = startY - CAP * z;
    for(const { c, ls } of footData){
      const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, ops: [] };
      ls.forEach((l, i) => {
        if(!l) return;
        const by = startY + i * lhz;
        const hs = hangSplit(l.s);
        const x = (c.wide ? left : colX[c.col]) - (hs.lead ? Math.min(advance(ctx, l.r, hs.lead, z), 0.9 * m) : 0);
        text(l.s, x, by, z, l.r, ink, true);
        const o = ops[ops.length - 1];
        b.ops.push(o);
        b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x + runWidth(ctx, l.r, l.s, z));
        b.y0 = Math.min(b.y0, by - CAP * z); b.y1 = Math.max(b.y1, by + DESC * z);
      });
      if(b.ops.length) blocks.push(b);
    }
  }

  // contrast guard for small lines
  const guard = P.textGuard || 'contrast';
  const paperC = P.htOn ? P.paper : P.srcBg;
  for(const b of blocks){
    if(guard !== 'contrast') continue;
    const bg = bgUnder(ctx, b.x0, b.y0, b.x1, b.y1);
    const need = textParts(P).src === 'all' && P.htOn ? GUARD_PRINT : GUARD_MIN;
    if(!bg || worst(ink, bg) >= need) continue;
    let best = ink, bv = worst(ink, bg);
    if(need === GUARD_MIN) for(const c of [accent, paperC, '#f3eee3', '#1c1916']){
      const v = worst(c, bg);
      if(v > bv + 0.25){ best = c; bv = v; }
    }
    if(bv >= need){ for(const o of b.ops) o.color = best; }
  }

  // title: flush-left to flush-right across cw; splits at space into 2 lines on narrow ratios
  const baseTr = set.title;
  const tr = baseTr.tr < -0.02 ? { ...baseTr, tr: -0.02, lh: Math.max(baseTr.lh, 0.98) } : baseTr;
  let tl = lines(P.text).map(s => s.trim()).filter(Boolean);
  if(narrow && tl.length === 1 && tl[0].includes(' ')){
    const words = tl[0].split(/\s+/);
    const mid = Math.ceil(words.length / 2);
    tl = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
  } else if(!narrow && tl.length > 1){
    tl = [tl.join(' ')];
  }
  const sc = Math.max(0.2, Math.min(1, P.textScale));
  let px = 0, boxes = [], cores = [];
  const parts = tl.map(hangSplit);
  const measure = p => { boxes = tl.map(s => inkBox(ctx, tr, s, p)); cores = parts.map(q => inkBox(ctx, tr, q.core, p)); };
  const roomM = 0.9 * m;
  const overL = (q, p) => q.lead ? Math.max(0, advance(ctx, tr, q.lead, p) - roomM) : 0;
  const overR = (q, p) => q.trail ? Math.max(0, advance(ctx, tr, q.trail, p) - roomM) : 0;
  const lineW = p => Math.max(...cores.map((b, i) => b.l + b.r + overL(parts[i], p) + overR(parts[i], p)));
  if(tl.length){
    measure(100);
    px = 100 * cw / Math.max(1, lineW(100)) * sc;
    measure(px);
    for(let i = 0; i < 2; i++){ px *= cw * sc / Math.max(1, lineW(px)); measure(px); }
  }
  const titleH = p => {
    const k = p / px, n = boxes.length;
    return n ? boxes[0].a * k + (n - 1) * p * tr.lh + boxes[n - 1].d * k : 0;
  };

  // vertical placement between arch (or topEnd in wide mode) and footTop
  const gapAbove = wide ? 1.0 * z : 1.1 * z;
  const gapBelow = wide ? 1.0 * z : 1.2 * z;
  const roomTop = (wide ? topEnd : (arch.y + arch.fh)) + gapAbove;
  const roomBot = footTop - gapBelow;
  const availH = Math.max(1, roomBot - roomTop);
  for(let i = 0; i < 2 && px; i++){
    if(titleH(px) <= availH * 0.96) break;
    const p2 = px * (availH * 0.96) / titleH(px);
    measure(p2); px = p2;
  }
  const lh = px * tr.lh;
  const th = titleH(px);
  const ty0 = roomTop + (availH - th) * (wide ? 0.56 : 0.45);
  const titleColor = P.textAccentOn ? accent : ink;
  const tops = [];
  if(tl.length){
    let by = ty0 + boxes[0].a;
    tl.forEach((s, i) => {
      const q = parts[i];
      const x = left + overL(q, px) + cores[i].l - (q.lead ? advance(ctx, tr, q.lead, px) : 0);
      tops.push({ t: 'text', s, x, y: by, px, r: tr, color: titleColor, alpha: A, title: true });
      by += lh;
    });
  }
  const out = [...under, ...tops, ...ops];
  const fx = { blend: P.textBlend === 'multiply', spread: Math.max(0, Math.min(1, +P.textSpread || 0)),
    seed: P.seed | 0, k: P._k || 1 };
  return { ops: out, box: opsBox(ctx, out, w, h), ink, accent, fx };
}

function layoutGrid(ctx, P, w, h, lum, T){
  if(T.adaptive) return layoutAdaptive(ctx, P, w, h, lum, T);
  const set = typeset(P.textFont);
  const S = Math.min(w, h);
  const m = T.margin * S;
  const tall = h / w > 1.5;
  const top = tall ? Math.max(m, h * TALL_TOP) : m;
  const bot = h - (tall ? Math.max(m, h * TALL_BOT) : m);
  const left = m, right = w - m, cw = right - left;
  const gut = T.gutter * S, colW = (cw - gut) / 2;
  const colX = [left, left + colW + gut];
  const z = T.z * S;
  const rB = roleOf(set, 'infoB'), rR = roleOf(set, 'info');
  const bleed = Math.max(0, Math.min(0.5, +P.textBleed || 0));
  const knock = !!P.textKnock;
  const at = T.title.at;
  // with the title running off its edge, the lines between it and that edge
  // join the columns at the other end
  let topCols = T.top || [], footCols = T.foot || [];
  if(bleed > 0 && at === 'bottom' && footCols.length){ topCols = mergeCols(topCols, footCols); footCols = []; }
  if(bleed > 0 && at === 'top' && topCols.length){ footCols = mergeCols(topCols, footCols); topCols = []; }
  // one baseline grid for every small line: hung from the top margin, and its
  // step nudged (by under 1 %) so the last foot line lands on the bottom margin
  const headY = top + CAP * z;
  const lh0 = z * (rR.lh || 1.2);
  const lhz = (bot - headY) / Math.max(1, Math.round((bot - headY) / lh0));
  const base = lockupInk(P, lum);
  let { ink, accent } = base;
  const A = Math.max(0, Math.min(1, P.textAlpha));
  const ops = [], under = [];
  const text = (s, x, y, px, r, color, small) => ops.push({ t: 'text', s, x, y, px, r, color, alpha: A, small });

  // a band across the bottom (or top): light paper with dark type (band), or
  // a field of the title's ink with the title cut out of it (knock)
  const hasBand = T.band || knock;
  let bandFill = null, titleColor = P.textAccentOn ? accent : ink, bandInk = ink;
  if(T.band && !knock){
    bandFill = P.htOn ? P.paper : (hexLum(ink) > 0.5 ? ink : '#f3eee3');
    if(hexLum(bandFill) < 0.6) bandFill = '#f3eee3';
    bandInk = hexLum(ink) < 0.5 ? ink : '#1c1916';
    titleColor = P.textAccentOn && Math.abs(hexLum(accent) - hexLum(bandFill)) > 0.25 ? accent : bandInk;
  } else if(knock){
    bandFill = titleColor;
    const paper = P.htOn ? P.paper : P.srcBg;
    bandInk = hexLum(bandFill) < 0.5 ? (hexLum(paper) > 0.6 ? paper : '#f3eee3') : '#1c1916';
  }

  // a column: its slots' lines, wrapped to the column (balanced); the first line bold
  function column(c){
    const out = [];
    let first = true;
    for(const k of c.lines){
      if(!filled(P[k])) continue;
      for(const para of lines(P[k])){
        const r = first ? rB : rR;
        if(!para.trim()){ if(out.length) out.push(null); continue; }
        for(const l of wrapBalanced(ctx, r, para.trim(), z, c.wide ? cw : colW)) out.push({ s: l, r });
        first = false;
      }
    }
    while(out.length && !out[out.length - 1]) out.pop();
    return out;
  }
  // columns hung from y (first baseline) or stood on y (last baseline)
  const blocks = [];
  function place(cols, y, fromTop){
    let span = 0;
    for(const c of cols){
      const ls = column(c);
      if(!ls.length) continue;
      const n = ls.length;
      span = Math.max(span, (n - 1) * lhz);
      const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, ops: [] };
      ls.forEach((l, i) => {
        if(!l) return;
        const by = fromTop ? y + i * lhz : y - (n - 1 - i) * lhz;
        const hs = hangSplit(l.s);
        const x = colX[c.col] - (hs.lead ? Math.min(advance(ctx, l.r, hs.lead, z), 0.9 * m) : 0);
        text(l.s, x, by, z, l.r, ink, true);
        const o = ops[ops.length - 1];
        b.ops.push(o);
        b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x + runWidth(ctx, l.r, l.s, z));
        b.y0 = Math.min(b.y0, by - CAP * z); b.y1 = Math.max(b.y1, by + DESC * z);
      });
      if(b.ops.length) blocks.push(b);
    }
    return span;
  }
  const hasCols = cols => (cols || []).some(c => c.lines.some(k => filled(P[k])));
  function measureSpan(cols){
    let span = 0;
    for(const c of cols){ const n = column(c).length; if(n) span = Math.max(span, (n - 1) * lhz); }
    return span;
  }

  // ---- the title, set to fill the measure (ink edge to ink edge); marks hang ----
  const tr = set.title;
  let tl = lines(P.text).map(s => s.replace(/\s+$/, ''));
  while(tl.length && !tl[tl.length - 1].trim()) tl.pop();
  tl = tl.filter(s => s.trim()).map(s => s.trim());
  if(T.title.oneLine && tl.length > 1) tl = [tl.join(' ')];
  const sc = Math.max(0.2, Math.min(1, P.textScale));
  const fillW = bleed > 0 ? w * (1 + 0.2 * bleed) : cw;
  const fillX = bleed > 0 ? (w - fillW) / 2 : left;
  let px = 0, boxes = [], cores = [];
  const parts = tl.map(hangSplit);
  const measure = p => { boxes = tl.map(s => inkBox(ctx, tr, s, p)); cores = parts.map(q => inkBox(ctx, tr, q.core, p)); };
  // a mark hangs into the margin as far as the margin goes; the rest of it
  // counts as part of the line (a huge 「 is wider than any margin)
  const room = bleed > 0 ? 0 : 0.9 * m;
  const overL = (q, p) => q.lead ? Math.max(0, advance(ctx, tr, q.lead, p) - room) : 0;
  const overR = (q, p) => q.trail ? Math.max(0, advance(ctx, tr, q.trail, p) - room) : 0;
  const lineW = p => Math.max(...cores.map((b, i) => b.l + b.r + overL(parts[i], p) + overR(parts[i], p)));
  if(tl.length){
    measure(100);
    px = 100 * fillW / Math.max(1, lineW(100)) * sc;
    measure(px);
    for(let i = 0; i < 2; i++){ px *= fillW * sc / Math.max(1, lineW(px)); measure(px); }
  }
  const titleH = p => {
    const k = p / px, n = boxes.length;
    return n ? boxes[0].a * k + (n - 1) * p * tr.lh + boxes[n - 1].d * k : 0;
  };

  // ---- room for the title between the columns ----
  const topSpan = hasCols(topCols) ? measureSpan(topCols) : -1;
  const topEnd = topSpan >= 0 ? headY + topSpan + DESC * z : top;
  const footSpan = hasCols(footCols) ? measureSpan(footCols) : -1;
  const footTop = footSpan >= 0 ? bot - footSpan - CAP * z : bot;
  const underS = T.under && filled(P[T.under.slot]) ? P[T.under.slot].trim().split('\n')[0] : '';
  const gapT = 1.1 * z;                         // title to the small lines
  const roomTop = topSpan >= 0 ? topEnd + 2 * z : (bleed > 0 && at === 'top' ? 0 : top);
  const roomBot = footSpan >= 0 ? footTop - gapT : (bleed > 0 && at === 'bottom' ? h : bot);
  const underH = underS ? gapT * 0.6 + CAP * z : 0;
  // a bleeding title gains the part of it that runs off the edge
  const lastH = () => boxes.length ? boxes[boxes.length - 1].a + boxes[boxes.length - 1].d : 0;
  const firstH = () => boxes.length ? boxes[0].a + boxes[0].d : 0;
  const extra = () => bleed > 0 ? bleed * (at === 'top' ? firstH() : lastH()) : 0;
  for(let i = 0; i < 2 && px; i++){
    const room = Math.max(1, roomBot - roomTop - underH + extra());
    const cap = Math.min(room * 0.98, T.title.max ? T.title.max * h + extra() : Infinity);
    if(titleH(px) <= cap) break;
    const p2 = px * cap / titleH(px);
    measure(p2); px = p2;
  }
  const lh = px * tr.lh;
  const th = titleH(px);
  let ty0;                                     // the ink top of the title
  if(at === 'top') ty0 = bleed > 0 ? roomTop - extra() : roomTop;
  else if(bleed > 0) ty0 = roomBot + extra() - underH - th;
  else {
    ty0 = roomBot - underH - th;
    // its last baseline on the grid of the small lines (never lower)
    if(tl.length){
      const lastB = ty0 + boxes[0].a + (tl.length - 1) * lh;
      const g = headY + Math.floor((lastB - headY) / lhz + 1e-6) * lhz;
      if(g > roomTop) ty0 += g - lastB;
    }
  }

  // ---- the band ----
  let band = null;
  if(hasBand && (tl.length || footSpan >= 0)){
    if(at === 'top'){
      const yEnd = underS ? ty0 + th + underH + DESC * z : ty0 + th;
      band = { y0: 0, y1: Math.min(h, yEnd + m * 0.9) };
    } else band = { y0: (tl.length ? ty0 : footTop) - m * 0.9, y1: h };
  }
  // (the title as a window onto the texture draws no band: the small lines sit on the ground)
  const bandShown = !textParts(P).mask;
  const inBand = y => bandShown && band && y >= band.y0 && y <= band.y1;

  // ---- the small lines ----
  if(topSpan >= 0) place(topCols, headY, true);
  if(footSpan >= 0) place(footCols, bot, false);
  if(underS){
    const y = ty0 + th + gapT * 0.6 + CAP * z;
    const wd = runWidth(ctx, rR, underS, z);
    text(underS, right - wd, y, z, rR, ink, true);
    const o = ops[ops.length - 1];
    blocks.push({ x0: right - wd, x1: right, y0: y - CAP * z, y1: y + DESC * z, ops: [o] });
  }
  // colours of the small lines: in the band its ink; elsewhere the ink, unless
  // the picture under a block leaves it below the minimum contrast (guard)
  const guard = P.textGuard || 'contrast';
  const paperC = P.htOn ? P.paper : P.srcBg;
  for(const b of blocks){
    if(inBand((b.y0 + b.y1) / 2)){ for(const o of b.ops){ o.color = bandInk; o.flat = hexLum(bandInk) > hexLum(bandFill); } continue; }
    if(guard === 'band'){ patch(b); continue; }
    if(guard !== 'contrast') continue;
    const bg = bgUnder(ctx, b.x0, b.y0, b.x1, b.y1);
    const need = textParts(P).src === 'all' && P.htOn ? GUARD_PRINT : GUARD_MIN;
    if(!bg || worst(ink, bg) >= need) continue;
    let best = ink, bv = worst(ink, bg);
    // printed into the picture, another ink is shifted by the print stage as
    // much as the one it replaces: go straight to the patch
    if(need === GUARD_MIN) for(const c of [accent, paperC, '#f3eee3', '#1c1916']){
      const v = worst(c, bg);
      if(v > bv + 0.25){ best = c; bv = v; }
    }
    if(bv >= need){ for(const o of b.ops) o.color = best; continue; }
    // no ink holds over a picture this busy: the block gets a paper patch
    patch(b);
  }
  function patch(b){
    const pad = z * 0.45;
    const color = patchFor(b.ops[0].color);
    under.push({ t: 'rule', x0: b.x0 - pad, x1: b.x1 + pad, y: (b.y0 + b.y1) / 2, th: b.y1 - b.y0 + pad * 2,
      color, alpha: A, fill: true });
    // light ink on a dark patch: a multiply blend would make it vanish
    for(const o of b.ops) o.flat = hexLum(o.color) > hexLum(color);
  }
  // the patch: paper or near-black, whichever stands further from the ink
  function patchFor(c){
    const light = hexLum(paperC) > 0.6 ? paperC : '#f3eee3', L = hexRel(c);
    return ratio(L, hexRel(light)) >= ratio(L, hexRel('#1c1916')) ? light : '#1c1916';
  }

  // ---- the title ----
  const tops = [];
  if(tl.length){
    let by = ty0 + boxes[0].a;
    tl.forEach((s, i) => {
      const q = parts[i];
      const x = fillX + overL(q, px) + cores[i].l - (q.lead ? advance(ctx, tr, q.lead, px) : 0);
      tops.push({ t: 'text', s, x, y: by, px, r: tr, color: titleColor, alpha: A, title: true });
      by += lh;
    });
  }
  const out = [...under];
  if(band){
    if(knock) out.push({ t: 'cut', x0: 0, x1: w, y0: band.y0, y1: band.y1, color: bandFill, alpha: A, cuts: tops, title: true });
    else out.push({ t: 'rule', x0: 0, x1: w, y: (band.y0 + band.y1) / 2, th: band.y1 - band.y0, color: bandFill, alpha: A, fill: true, title: true });
  }
  if(!knock) out.push(...tops);
  out.push(...ops);
  const fx = { blend: P.textBlend === 'multiply', spread: Math.max(0, Math.min(1, +P.textSpread || 0)),
    seed: P.seed | 0, k: P._k || 1 };
  // the box covers the knockout slab too (as a fill rule), or the letterpress
  // layer would clip it
  const asRule = o => o.t === 'cut' ? { t: 'rule', x0: o.x0, x1: o.x1, y: (o.y0 + o.y1) / 2, th: o.y1 - o.y0 } : o;
  return { ops: out, box: opsBox(ctx, [...out.map(asRule), ...tops], w, h), ink, accent, fx };
}

/* ---- drawing the grid templates' ops: cut-outs, overprint, ink spread ---- */
function drawCut(ctx, op){
  const cv = ctx.canvas;
  // page coordinates; the context may be translated (the letterpress layer
  // draws into a canvas that covers only the text's box), so the canvas's
  // edges in page coordinates are (-e, -f) and (width - e, height - f)
  const tm = ctx.getTransform(), ox = -tm.e, oy = -tm.f;
  const y0 = Math.max(oy, Math.floor(op.y0)), y1 = Math.min(oy + cv.height, Math.ceil(op.y1));
  const x0 = Math.max(ox, Math.floor(op.x0)), x1 = Math.min(ox + cv.width, Math.ceil(op.x1));
  if(x1 <= x0 || y1 <= y0) return;
  const off = document.createElement('canvas');
  off.width = x1 - x0; off.height = y1 - y0;
  const c = off.getContext('2d');
  c.fillStyle = op.color;
  c.fillRect(0, 0, off.width, off.height);
  c.translate(-x0, -y0);
  c.globalCompositeOperation = 'destination-out';
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  for(const o of op.cuts) drawRun(c, { ...o, color: '#000', alpha: 1 });
  ctx.save();
  ctx.globalAlpha = op.alpha;
  ctx.drawImage(off, x0, y0);
  ctx.restore();
  off.width = off.height = 0;
}
function drawPlain(ctx, ops, blend){
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for(const o of ops){
    ctx.globalCompositeOperation = 'source-over';
    if(o.t === 'cut'){ drawCut(ctx, o); continue; }
    if(o.t === 'rule'){
      ctx.globalAlpha = o.alpha;
      ctx.fillStyle = o.color;
      ctx.fillRect(o.x0, o.y - o.th / 2, o.x1 - o.x0, o.th);
      continue;
    }
    if(blend && !o.flat) ctx.globalCompositeOperation = 'multiply';
    drawRun(ctx, o);
  }
  ctx.restore();
}
// ink spread: the type drawn on its own layer, softened a little and cut
// again at a noisy threshold, so the edges swell and wander like ink on
// paper. The noise is laid on design pixels (x / k), so ×1 and ×3 match.
function drawGridOps(ctx, ops, fx, w, h){
  if(!(fx.spread > 0)){ drawPlain(ctx, ops, fx.blend); return; }
  // the band and the patches are plain rectangles: drawn as they are, with
  // no spread (their straight edges would only blur), under the rest
  const fills = ops.filter(o => o.t === 'rule');
  if(fills.length) drawPlain(ctx, fills, false);
  // then the slab, then the type that goes on top of it; the type that
  // multiplies into the picture is its own layer (light ink on a dark slab
  // or patch stays flat: o.flat)
  const rest = ops.filter(o => o.t !== 'rule');
  const mult = o => fx.blend && o.t === 'text' && !o.flat;
  spreadLayer(ctx, rest.filter(o => o.t === 'cut'), fx, w, h, false);
  spreadLayer(ctx, rest.filter(o => o.t === 'text' && !mult(o)), fx, w, h, false);
  spreadLayer(ctx, rest.filter(mult), fx, w, h, true);
}
function spreadLayer(ctx, ops, fx, w, h, multiply){
  if(!ops.length) return;
  const S = Math.min(w, h), k = fx.k;
  const b = opsBox(ctx, ops.filter(o => o.t !== 'cut'), w, h);
  let x0 = 0, y0 = 0, x1 = w, y1 = h;
  if(b && !ops.some(o => o.t === 'cut')){
    const pad = 0.02 * S;
    x0 = Math.max(0, Math.floor(b.x0 - pad)); y0 = Math.max(0, Math.floor(b.y0 - pad));
    x1 = Math.min(w, Math.ceil(b.x1 + pad)); y1 = Math.min(h, Math.ceil(b.y1 + pad));
  }
  const W = x1 - x0, H = y1 - y0;
  if(W <= 0 || H <= 0) return;
  // every op of a layout carries the same alpha (textAlpha): the layer is drawn
  // solid, so the threshold below sees the edges and not the opacity, and the
  // opacity is applied when the layer goes onto the picture
  const alpha = ops[0].alpha;
  const lay = document.createElement('canvas'); lay.width = W; lay.height = H;
  const lc = lay.getContext('2d');
  lc.translate(-x0, -y0);
  drawPlain(lc, ops.map(o => o.alpha === 1 ? o : { ...o, alpha: 1 }), false);
  const soft = document.createElement('canvas'); soft.width = W; soft.height = H;
  const sc = soft.getContext('2d', { willReadFrequently: true });
  sc.filter = `blur(${(0.0006 + 0.0008 * fx.spread) * S}px)`;
  sc.drawImage(lay, 0, 0);
  sc.filter = 'none';
  const id = sc.getImageData(0, 0, W, H), d = id.data;
  const gain = 0.05 * fx.spread, rough = 0.22 * fx.spread, s = fx.seed + 909;
  for(let y = 0, i = 0; y < H; y++){
    const Y = (y + y0) / k;
    for(let x = 0; x < W; x++, i += 4){
      const a = d[i + 3];
      if(a === 0 || a === 255) continue;
      const X = (x + x0) / k;
      const n = vnoise(X / 1.4, Y / 1.4, s) * 0.6 + vnoise(X / 6, Y / 6, s + 1) * 0.4;
      let t = (a / 255 + gain + n * rough - 0.42) / 0.16;
      t = t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
      d[i + 3] = t * 255;
    }
  }
  sc.putImageData(id, 0, 0);
  ctx.save();
  ctx.globalAlpha = alpha;
  if(multiply) ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(soft, x0, y0);
  ctx.restore();
  lay.width = lay.height = soft.width = soft.height = 0;
}

export function drawLockupOps(ctx, ops){
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for(const o of ops){
    if(o.t === 'rule'){
      ctx.globalAlpha = o.alpha;
      ctx.fillStyle = o.color;
      ctx.fillRect(o.x0, o.y - o.th / 2, o.x1 - o.x0, o.th);
    } else drawRun(ctx, o);
  }
  ctx.restore();
}

// part: 'all' (default) | 'title' | 'small' (see textParts)
export function drawLockup(P, ctx, w, h, lum, part){
  ctx.save();
  const L = layoutLockup(ctx, P, w, h, lum);
  ctx.restore();
  const ops = part && part !== 'all' ? L.ops.filter(o => inPart(o, part)) : L.ops;
  if(L.fx) drawGridOps(ctx, ops, L.fx, w, h);
  else drawLockupOps(ctx, ops);
  return L;
}

// the title alone in white on a transparent canvas: the window a texture
// shows through (textFill 'texture'). The ink spread, when set, roughens it
// like the printed title would be.
export function drawTitleMask(P, ctx, w, h){
  ctx.save();
  const L = layoutLockup(ctx, P, w, h, 0.5);
  ctx.restore();
  const ops = L.ops.filter(o => o.title && o.t === 'text').map(o => ({ ...o, color: '#ffffff', alpha: 1 }));
  if(L.fx) drawGridOps(ctx, ops, { ...L.fx, blend: false }, w, h);
  else drawLockupOps(ctx, ops);
}

// (font, text) pairs the lockup will draw, for loading webfont subsets ahead
export function lockupRuns(P){
  const T = LOCKUPS[P.textLayout];
  if(!T) return [];
  const set = typeset(P.textFont);
  const runs = [];
  const add = (role, s) => {
    if(!filled(s)) return;
    const r = set[role];
    runs.push({ font: roleFont(r, 40), text: caseOf(r, String(s)) });
    if(r.sc) runs.push({ font: roleFont(r, 40), text: String(s).toUpperCase() });
  };
  if(T.kind === 'grid'){
    add('title', P.text);
    const info = (k, i) => {
      if(!filled(P[k])) return;
      for(const name of i ? ['info', 'infoB'] : ['infoB', 'info']){
        const r = roleOf(set, name);
        runs.push({ font: roleFont(r, 40), text: caseOf(r, String(P[k])) });
      }
    };
    for(const c of [...(T.top || []), ...(T.foot || [])]) c.lines.forEach(info);
    if(T.under) info(T.under.slot, 1);
    return runs;
  }
  add(T.head.role, P.textTop); add(T.head.role, P.textTopR);
  for(const it of T.main.items){
    if(it.slot) add(it.role, P[it.slot]);
    if(it.mark) add('title', '“');
  }
  for(const f of T.foot){
    if(f.cols) add(f.role, P[f.cols]);
    if(f.left) add(f.role, P[f.left]);
    if(f.right) add(f.rightRole || f.role, P[f.right]);
  }
  return runs;
}
