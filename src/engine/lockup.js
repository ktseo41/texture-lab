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

import { typeset, roleFont } from './typesets.js';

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
};

export const LAYOUT_IDS = ['simple', 'album', 'poster', 'quote', 'cover'];
export const SLOT_KEYS = ['textTop', 'textTopR', 'text', 'textSub', 'textBody', 'textFoot', 'textFootR'];

// the slots a layout reads (simple: only the one block)
export function layoutSlots(id){
  const T = LOCKUPS[id];
  if(!T) return ['text'];
  const s = new Set(['textTop', 'textTopR']);
  for(const it of T.main.items) if(it.slot) s.add(it.slot);
  for(const f of T.foot){ if(f.left) s.add(f.left); if(f.right) s.add(f.right); if(f.cols) s.add(f.cols); }
  return SLOT_KEYS.filter(k => s.has(k));
}

export function isLockup(P){ return !!LOCKUPS[P.textLayout]; }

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
    });
    y += b.h;
  }

  // bounding box of everything drawn (for the letterpress layer)
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for(const o of ops){
    if(o.t === 'rule'){ x0 = Math.min(x0, o.x0); x1 = Math.max(x1, o.x1); y0 = Math.min(y0, o.y - o.th); y1 = Math.max(y1, o.y + o.th); }
    else { x0 = Math.min(x0, o.x - o.px * 0.2); x1 = Math.max(x1, o.x + o.px * 0.2 + runWidth(ctx, o.r, o.s, o.px)); y0 = Math.min(y0, o.y - o.px); y1 = Math.max(y1, o.y + o.px * 0.4); }
  }
  return { ops, box: ops.length ? { x0, y0, x1, y1 } : null, ink, accent };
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

export function drawLockup(P, ctx, w, h, lum){
  ctx.save();
  const L = layoutLockup(ctx, P, w, h, lum);
  ctx.restore();
  drawLockupOps(ctx, L.ops);
  return L;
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
