// all render parameters + factory presets

export const DEFAULTS = {
  // canvas
  width: 1200, height: 800, seed: 7,
  // source
  srcMode: "blobs",          // blobs | linear | streaks | glow | image
  srcBg: "#9a9a92",
  srcC1: "#2b2b2b", srcC2: "#e8e4d8", srcC3: "#555550",
  srcC4: "#8a4a3a", srcC5: "#3a5a6a",
  blobColors: 3,
  blobCount: 6, blobScale: 55, blobIrregular: 0.5, blobSoft: 30,
  gradAngle: 45,
  streakCount: 2, streakCurve: 0.6, streakWidth: 25, streakRainbow: 0.5, streakHue: 0,
  glowX: 50, glowY: 50, glowSize: 70, glowRound: 0.5, glowSoft: 0.4, glowWarp: 0.15,
  srcContrast: 0, srcBright: 0, posterize: 0,
  // text — one block. textPlace "source" draws it into the source, so it screens
  // into dots like everything else (the original behaviour, kept as default so
  // old links render the same); "top" draws it crisp over all effects
  textOn: false, text: "TEXTURE\nLAB", textSize: 18,
  textX: 50, textY: 50, textColor: "#111111", textAlpha: 1.0, textCursor: false,
  textPlace: "source",       // source | top
  textFont: "heavy",         // heavy | regular | serif | mono
  textAlign: "left",         // left | center | right (lines inside the block)
  textLine: 0.98,            // line height × size
  textTrack: -0.03,          // letter spacing × size (em)
  textWrap: 0,               // max line width, % of canvas width; 0 = no wrapping
  // text layout template (engine/lockup.js). "simple" is the one block above.
  // In a template, `text` is the main text (title, headline or quote) and the
  // other slots are lines around it; an empty slot is left out
  textLayout: "simple",      // simple | album | poster | quote | cover
  textTop: "", textTopR: "", textSub: "", textBody: "", textFoot: "", textFootR: "",
  textScale: 1,              // size of the template's main block
  textOrn: true,             // hairline rules and the quote mark
  textInkAuto: true,         // template ink: warm off-white or warm brown by the background
  textAccentOn: false, textAccent: "#b5532d", // second ink for the italic line and quote mark
  // subject image (e.g. an app screenshot) composited crisp over everything;
  // the pixels are not part of the state (like the source upload)
  shotOn: false, shotX: 50, shotY: 50,
  shotSize: 70,              // fits inside this % of the canvas
  shotRadius: 24,            // corner radius, design px
  shotShadow: 0.5,           // 0..1
  shotBorder: false,         // hairline edge
  // letterpress: the text pressed into the paper (engine/letterpress.js)
  lpOn: false, lpDepth: 0.6, lpSqueeze: 0.5, lpUneven: 0.4,
  // export: output = design size × exportScale (not a look param)
  exportScale: 1,
  // halftone
  htOn: true,
  cell: 6, shape: "circle", dotGain: 1.0, dotMax: 1.45, dotMin: 0.02,
  sizeJitter: 0, posJitter: 0, roughness: 0, inkOpacity: 1.0,
  paper: "#ffffff",
  cOn: true, mOn: true, yOn: true, kOn: true,
  cAng: 15, mAng: 75, yAng: 0, kAng: 45,
  cOffX: 0, cOffY: 0, mOffX: 0, mOffY: 0, yOffX: 0, yOffY: 0, kOffX: 0, kOffY: 0,
  misreg: 0,
  cInk: "#00adee", mInk: "#ec008c", yInk: "#fff200", kInk: "#231f20",
  // print mode: CMYK halftone or a risograph in 2–3 spot inks (engine/riso.js);
  // paper and misreg are shared by both
  printMode: "cmyk",         // cmyk | riso
  risoCount: 2,
  risoInk1: "#ff48b0", risoInk2: "#0078bf", risoInk3: "#ffe800",
  risoDensity: 1, risoGrain: 0.35, risoMottle: 0.25, risoTooth: 0.2,
  // fractal glass (ribbed-glass refraction overlay)
  fgOn: false, fgPattern: "vertical", // vertical | grid | pyramid | wave
  fgWidth: 30, fgIrregular: 0.5, fgRefract: 80,
  fgShade: 0.5, fgDispersion: 0.3, fgFrost: 6, fgFade: 0.5,
  // grunge
  turbAmt: 0, turbScale: 40, fleck: 0, dust: 0,
  // grain
  grainAmt: 0, grainSize: 1, grainChroma: 0.15, grainMid: 0,
};

// the user's content: kept when switching presets, left out of saved presets.
// Every text* key is content: the words and also how they are set (template,
// type setup, ink). The template looks below carry such keys as samples: when
// a look is picked, a content value the user has not changed follows the look
// (main.js, sampleContent); one the user wrote or chose is kept.
export const CONTENT_KEYS = Object.keys(DEFAULTS).filter(k =>
  k === 'width' || k === 'height' || k === 'exportScale' || k.startsWith('text') || k.startsWith('shot'));

// only keys that differ from DEFAULTS; values whose visual effect measured
// below perception (pixel-diff audit, 2026-07) were dropped
export const PRESETS = {
  printGrunge: {
    seed: 11,
    srcBg:"#84847c", srcC1:"#3a3a38", srcC2:"#d8d4c6", srcC3:"#5a5a54",
    blobCount:8, blobScale:60, blobIrregular:0.65, blobSoft:40,
    cell:5, dotMax:1.22, sizeJitter:0.45, posJitter:0.3, roughness:0.5,
    cOn:false, mOn:false, yOn:false,
    fleck:0.55, dust:0.25,
  },
  grainGradient: {
    seed: 4,
    srcBg:"#8fd12e", srcC1:"#22251a", srcC2:"#e6cf3c", srcC3:"#a8c832",
    blobCount:4, blobScale:85, blobIrregular:0.75, blobSoft:90,
    htOn:false,
    grainAmt:0.38, grainChroma:0.12,
  },
  popGlitch: {
    seed: 23,
    srcBg:"#1cc4d8", srcC1:"#c81e0a", srcC2:"#e8f8ff", srcC3:"#124a20",
    blobScale:70, blobIrregular:0.6, blobSoft:25,
    srcContrast:18, srcBright:4, posterize:5,
    cell:9, shape:"diamond", dotMax:1.32, dotMin:0.03,
    sizeJitter:0.15, posJitter:0.1, roughness:0.2,
    misreg:6, turbAmt:10, turbScale:55,
  },
  cleanCmyk: {
    seed: 2,
    srcBg:"#e8e2d5", srcC1:"#d43a6a", srcC2:"#2a6ad4", srcC3:"#e8b23a",
    blobCount:5, blobScale:75, blobSoft:35, srcContrast:5,
    cell:8, dotMax:1.35,
  },
  newsprint: {
    seed: 31,
    srcBg:"#b8b4a8", srcC1:"#2a2a2a", srcC2:"#e2ddcc", srcC3:"#6a685e",
    blobCount:7, blobScale:65, blobIrregular:0.6, blobSoft:45, srcContrast:12,
    cell:4, dotGain:1.05, dotMax:1.4,
    sizeJitter:0.3, posJitter:0.2, roughness:0.4, inkOpacity:0.92,
    cOn:false, mOn:false, yOn:false,
    paper:"#f2ecdd", dust:0.35,
    grainAmt:0.1, grainChroma:0.05,
  },
  fractalGlass: {
    seed: 87113,
    srcBg:"#5667c8", srcC1:"#9aa2ce", srcC2:"#d8d1ba", srcC3:"#dadaa9",
    blobIrregular:0.34, blobSoft:39,
    srcContrast:35, posterize:5,
    htOn:false,
    fgOn:true, fgWidth:32, fgIrregular:0, fgRefract:143,
    fgShade:0.34, fgDispersion:0.46, fgFrost:23.5, fgFade:1,
    grainAmt:0.06,
  },
  // ⑦–⑧ built from X bookmark references (2026-12)
  lightStreaks: {
    seed: 9,
    srcMode:"streaks", srcBg:"#07080d", srcC1:"#eef2ff", srcC2:"#4d72f0", srcC3:"#ff8a4a",
    gradAngle:70, streakCount:2, streakCurve:1, streakWidth:30, streakRainbow:0.5, streakHue:0.7,
    htOn:false,
    grainAmt:0.3, grainChroma:0.14, grainMid:0.5,
  },
  colorGlow: {
    seed: 11,
    srcMode:"glow", srcBg:"#020205", srcC1:"#ff9a3c", srcC2:"#e04ad8", srcC3:"#2f5bff",
    gradAngle:90, glowX:50, glowY:48, glowSize:70, glowRound:0.45, glowSoft:0.55, glowWarp:0.3,
    htOn:false,
    grainAmt:0.2, grainChroma:0.1,
  },
  // ⑨–⑫ template looks from the art-direction study (2026-12): a background,
  // a print effect and a text lockup with sample words (invented names; the
  // quote is Yun Dong-ju's 「서시」, 1941, public domain)
  lateSet: {
    seed: 5,
    srcMode:"glow", srcBg:"#0e1117", srcC1:"#c8a24a", srcC2:"#7a2e2a", srcC3:"#2f5d8a",
    gradAngle:90, glowX:50, glowY:44, glowSize:62, glowRound:0.45, glowSoft:0.6, glowWarp:0.25,
    htOn:false,
    grainAmt:0.24, grainChroma:0.08, grainMid:0.5,
    textOn:true, textPlace:"top", textLayout:"album", textFont:"editorial",
    text:"Stay a\nWhile", textTop:"Soul Series  No. 7", textTopR:"Stereo",
    textSub:"Otis Gray & the Late Bloomers", textFoot:"Side A & B   33⅓ rpm", textFootR:"잠시 머물러요",
    textInkAuto:false, textColor:"#efe6d2", textAccentOn:true, textAccent:"#d9b56a",
  },
  soulRevue: {
    seed: 12,
    srcMode:"linear", gradAngle:90, srcBg:"#f1d9a8", srcC1:"#e05a2a", srcC2:"#f0a030",
    printMode:"riso", risoCount:3, risoInk1:"#e8562a", risoInk2:"#f2b632", risoInk3:"#3b2418",
    paper:"#f3ead6", misreg:4, risoGrain:0.3, risoMottle:0.3, risoTooth:0.25,
    textOn:true, textPlace:"source", textLayout:"poster", textFont:"soft70",
    text:"Soul\nRevue", textTop:"Vinyl Night  Vol. 3", textTopR:"Seoul",
    textSub:"토요일 밤, 바이닐로 듣는 소울", textFoot:"12.27 Sat", textFootR:"19:30–23:00",
    textBody:"레코드바 느린 오후 2층\n서울 중구 을지로 3가\n입장 25,000원, 한 잔 포함\nDJ 김현 · 박소울",
    textInkAuto:false, textColor:"#2a1610",
  },
  quietLine: {
    seed: 3,
    srcBg:"#e8dfcc", srcC1:"#cbbd9f", srcC2:"#f2ebdc", srcC3:"#dccfb4",
    blobCount:5, blobScale:80, blobSoft:60,
    cell:4, cOn:false, mOn:false, yOn:false, kInk:"#6a5847", paper:"#f1e9d8",
    dust:0.25, grainAmt:0.08, grainChroma:0.04,
    lpOn:true, lpDepth:0.7, lpSqueeze:0.45, lpUneven:0.35,
    textOn:true, textPlace:"top", textLayout:"quote", textFont:"garamond",
    text:"별을 노래하는 마음으로\n모든 죽어 가는 것을\n사랑해야지", textTop:"No. 07", textTopR:"Poems, 1941",
    textFoot:"윤동주, 「서시」", textFootR:"1941",
    textInkAuto:false, textColor:"#221c18", textAccentOn:true, textAccent:"#8a2e22",
  },
  risoZine: {
    seed: 21,
    srcBg:"#f4efe4", srcC1:"#ff48b0", srcC2:"#3d5588", srcC3:"#f4efe4",
    blobCount:5, blobScale:75, blobIrregular:0.6, blobSoft:70,
    printMode:"riso", risoInk1:"#ff48b0", risoInk2:"#3d5588", paper:"#f4efe4", misreg:5,
    textOn:true, textPlace:"source", textLayout:"cover", textFont:"hahmlet",
    text:"밤의 산책", textTop:"Issue 03", textTopR:"2026 겨울",
    textSub:"Notes on walking after dark", textBody:"서울의 골목을 걷는 열두 가지 방법과\n그 길에서 만난 사람들",
    textFoot:"Riso Print", textFootR:"8,000원",
    textInkAuto:false, textColor:"#3d5588", textAccentOn:true, textAccent:"#ff48b0",
  },
};
