// type setups: which face, weight, tracking and leading each text role uses.
// A role's family list runs Latin face first, Korean face second, so mixed
// text picks each glyph from the right face. Roles:
//   title  the display line (album title, headline, cover title; the simple block)
//   sub    the secondary line (artist, credit): an italic where the setup has one
//   label  small letterspaced caps for the top and bottom lines
//   num    numerals and short info (dates, times, years)
//   quote  long display text: a quote, a Korean subhead
//   small  body copy and details
// tr = tracking in em, lh = leading × size, up = uppercase,
// sc = canvas fontVariantCaps (real small caps where the face has them),
// scale = size factor so the setups sit at a similar visual size.

const role = (fam, wt, o = {}) => ({ fam, wt, style: 'normal', tr: 0, lh: 1.25, scale: 1, ...o });

export const TYPESETS = {
  // ---- the four setups ----
  soft70: {
    aliases: ['FrauncesSoftD', 'FrauncesSoftI', 'FrauncesText', 'GowunBatang', 'GowunBatangI'],
    title: role(['FrauncesSoftD', 'GowunBatang'], 800, { tr: -0.025, lh: 0.9 }),
    sub:   role(['FrauncesSoftI', 'GowunBatangI'], 500, { style: 'italic', tr: -0.01 }),
    label: role(['FrauncesText', 'GowunBatang'], 600, { tr: 0.16, up: true }),
    num:   role(['FrauncesText', 'GowunBatang'], 600, { tr: 0.02 }),
    quote: role(['FrauncesText', 'GowunBatang'], 700, { tr: -0.02, lh: 1.5 }),
    small: role(['GowunBatang'], 400, { lh: 1.6 }),
  },
  garamond: {
    aliases: ['EBGaramond', 'NotoSerifKRL', 'NotoSerifKRLI'],
    title: role(['EBGaramond', 'NotoSerifKRL'], 400, { tr: -0.015, lh: 0.95, scale: 1.04 }),
    sub:   role(['EBGaramond', 'NotoSerifKRLI'], 400, { style: 'italic', scale: 1.05 }),
    label: role(['EBGaramond', 'NotoSerifKRL'], 400, { tr: 0.1, sc: 'all-small-caps' }),
    num:   role(['EBGaramond', 'NotoSerifKRL'], 400, { tr: 0.02, scale: 1.05 }),
    quote: role(['EBGaramond', 'NotoSerifKRL'], 400, { tr: -0.02, lh: 1.65 }),
    small: role(['EBGaramond', 'NotoSerifKRL'], 400, { lh: 1.65 }),
  },
  editorial: {
    aliases: ['InstrSerif', 'InstrSans', 'MaruBuri', 'MaruBuriI'],
    title: role(['InstrSerif', 'MaruBuri'], 400, { tr: -0.025, lh: 0.88, scale: 1.14 }),
    sub:   role(['InstrSerif', 'MaruBuriI'], 400, { style: 'italic', tr: -0.01, scale: 1.08 }),
    label: role(['InstrSans', 'MaruBuri'], 500, { tr: 0.14, up: true }),
    num:   role(['InstrSans', 'MaruBuri'], 500, { tr: 0.01 }),
    quote: role(['InstrSerif', 'MaruBuri'], 400, { tr: -0.02, lh: 1.6 }),
    small: role(['InstrSans', 'MaruBuri'], 500, { lh: 1.6 }),
  },
  hahmlet: {
    aliases: ['Hahmlet'],
    title: role(['Hahmlet'], 900, { tr: -0.04, lh: 0.92 }),
    sub:   role(['Hahmlet'], 300, { tr: -0.01 }),
    label: role(['Hahmlet'], 500, { tr: 0.16, up: true }),
    num:   role(['Hahmlet'], 500, { tr: 0.02 }),
    quote: role(['Hahmlet'], 800, { tr: -0.04, lh: 1.42 }),
    small: role(['Hahmlet'], 300, { lh: 1.6 }),
  },
  // ---- the original single fonts, kept for old links; in a template they
  // pair with IBM Plex Mono for the small lines ----
  heavy: {
    aliases: [],
    title: role(['Pretendard Variable', 'Pretendard'], 800, { tr: -0.03, lh: 0.98, generic: 'sans-serif' }),
    sub:   role(['Pretendard Variable', 'Pretendard'], 500, { tr: -0.01, generic: 'sans-serif' }),
    label: role(['IBM Plex Mono', 'Pretendard Variable'], 600, { tr: 0.12, up: true, generic: 'monospace' }),
    num:   role(['IBM Plex Mono', 'Pretendard Variable'], 600, { generic: 'monospace' }),
    quote: role(['Pretendard Variable', 'Pretendard'], 700, { tr: -0.03, lh: 1.45, generic: 'sans-serif' }),
    small: role(['Pretendard Variable', 'Pretendard'], 500, { lh: 1.55, generic: 'sans-serif' }),
  },
  regular: {
    aliases: [],
    title: role(['Pretendard Variable', 'Pretendard'], 500, { tr: -0.03, lh: 0.98, generic: 'sans-serif' }),
    sub:   role(['Pretendard Variable', 'Pretendard'], 500, { tr: -0.01, generic: 'sans-serif' }),
    label: role(['IBM Plex Mono', 'Pretendard Variable'], 600, { tr: 0.12, up: true, generic: 'monospace' }),
    num:   role(['IBM Plex Mono', 'Pretendard Variable'], 600, { generic: 'monospace' }),
    quote: role(['Pretendard Variable', 'Pretendard'], 500, { tr: -0.03, lh: 1.45, generic: 'sans-serif' }),
    small: role(['Pretendard Variable', 'Pretendard'], 500, { lh: 1.55, generic: 'sans-serif' }),
  },
  serif: {
    aliases: [],
    title: role(['Noto Serif KR', 'Nanum Myeongjo'], 700, { tr: -0.03, lh: 1.05 }),
    sub:   role(['Noto Serif KR', 'Nanum Myeongjo'], 700, { tr: -0.01 }),
    label: role(['IBM Plex Mono', 'Noto Serif KR'], 600, { tr: 0.12, up: true }),
    num:   role(['IBM Plex Mono', 'Noto Serif KR'], 600),
    quote: role(['Noto Serif KR', 'Nanum Myeongjo'], 700, { tr: -0.03, lh: 1.5 }),
    small: role(['Noto Serif KR', 'Nanum Myeongjo'], 700, { lh: 1.6 }),
  },
  mono: {
    aliases: [],
    title: role(['IBM Plex Mono', 'Pretendard Variable'], 600, { tr: -0.02, lh: 1.0, generic: 'monospace' }),
    sub:   role(['IBM Plex Mono', 'Pretendard Variable'], 600, { generic: 'monospace' }),
    label: role(['IBM Plex Mono', 'Pretendard Variable'], 600, { tr: 0.12, up: true, generic: 'monospace' }),
    num:   role(['IBM Plex Mono', 'Pretendard Variable'], 600, { generic: 'monospace' }),
    quote: role(['IBM Plex Mono', 'Pretendard Variable'], 600, { tr: -0.02, lh: 1.45, generic: 'monospace' }),
    small: role(['IBM Plex Mono', 'Pretendard Variable'], 600, { lh: 1.55, generic: 'monospace' }),
  },
};

// the four setups first: they are the main choices
export const SETUP_IDS = ['soft70', 'garamond', 'editorial', 'hahmlet'];
export const LEGACY_FONTS = ['heavy', 'regular', 'serif', 'mono'];
export const FONT_IDS = [...SETUP_IDS, ...LEGACY_FONTS];

export function typeset(id){ return TYPESETS[id] || TYPESETS.heavy; }
export function isSetup(id){ return SETUP_IDS.includes(id); }

// CSS font string for a role at px
export function roleFont(r, px){
  return `${r.style} ${r.wt} ${px}px ${r.fam.map(f => `"${f}"`).join(', ')}, ${r.generic || 'serif'}`;
}
