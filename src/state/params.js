// all render parameters + factory presets

export const DEFAULTS = {
  // canvas
  width: 1200, height: 800, seed: 7,
  // source
  srcMode: "blobs",          // blobs | linear | streaks | glow | figure | image
  srcBg: "#9a9a92",
  srcC1: "#2b2b2b", srcC2: "#e8e4d8", srcC3: "#555550",
  srcC4: "#8a4a3a", srcC5: "#3a5a6a",
  blobColors: 3,
  blobCount: 6, blobScale: 55, blobIrregular: 0.5, blobSoft: 30,
  gradAngle: 45,
  streakCount: 2, streakCurve: 0.6, streakWidth: 25, streakRainbow: 0.5, streakHue: 0,
  glowX: 50, glowY: 50, glowSize: 70, glowRound: 0.5, glowSoft: 0.4, glowWarp: 0.15,
  srcContrast: 0, srcBright: 0, posterize: 0,
  // figure (engine/figure.js): one flat shape on the ground. Kind, centre (%
  // of width / height), size (% of the shorter side; for type, the widest
  // line as % of the width), count (rays, bars, rings), angle, colours used
  // (srcC1..C3) and how far the seed may move it
  figKind: "disc", figX: 50, figY: 42, figSize: 80, figCount: 12, figAngle: 0,
  figColors: 1, figWander: 0.5,
  // the figure over an original texture (srcMode other than figure / image):
  // off | paint (drawn into the source in figInk / figInk2, then printed) |
  // mask (the texture only inside the figure, on the flat figBg) |
  // window (the glass only inside the figure). figBlend: how paint lays the
  // inks on the source; figEdge: ink-spread roughness of the figure's edge;
  // figH / figRound: the frame's height (% of the canvas height) and corners
  figMode: "off", figBlend: "normal", figBg: "#f2ede3", figInk: "#1d1b1a", figInk2: "#e8562a",
  figEdge: 0, figH: 60, figRound: 0,
  // text — one block. textPlace "source" draws it into the source, so it screens
  // into dots like everything else (the original behaviour, kept as default so
  // old links render the same); "top" draws it crisp over all effects
  textOn: false, text: "TEXTURE\nLAB", textSize: 18,
  textX: 50, textY: 50, textColor: "#111111", textAlpha: 1.0, textCursor: false,
  textPlace: "source",       // source | top | split (templates: the title
                             // printed into the source, the small lines crisp on top)
  textFill: "solid",         // solid | texture: the title is a window onto the
                             // texture on the flat figBg, the small lines on top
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
  // grid templates only (swiss, masthead, band): how the type meets the picture.
  // blend: multiply prints the type over the picture so overlaps make a third
  // colour; knock: the title cut out of a field of its ink; bleed: the title
  // runs off the edge by this share of its height; spread: ink spread on the
  // type's edges; guard: small lines over a picture that would hide them
  // switch ink (contrast), sit on a paper patch (band) or stay (off)
  textBlend: "normal", textKnock: false, textBleed: 0, textSpread: 0, textGuard: "contrast",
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
  // lightStreaks, colorGlow: built from X bookmark references (2026-12)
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
  // template looks from the art-direction study (2026-12): a background,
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

  // one strong shape and the type designed together (big shape source,
  // grid layouts). The text is sample copy for each look.
  overprint: {
    seed: 6,
    srcMode:"figure", figKind:"disc", figX:80, figY:64, figSize:92, figWander:0.6,
    srcBg:"#f4efe4", srcC1:"#0078bf",
    printMode:"riso", risoCount:2, risoInk1:"#ff48b0", risoInk2:"#0078bf", paper:"#f4efe4",
    misreg:4, risoGrain:0.32, risoMottle:0.25, risoTooth:0.2,
    textOn:true, textPlace:"source", textLayout:"swiss", textFont:"grotesk", textBlend:"multiply", textBleed:0.2,
    text:"Deep\nPocket", textTop:"45 RPM Night  Vol. 6", textTopR:"Euljiro",
    textSub:"토요일 밤, 7인치 판으로 트는 소울과 펑크",
    textBody:"을지로 3가 지하 1층 홀\n선곡 윤재 · 하린 · 태오\n입장 18,000원, 맥주 한 잔\n예매 없이 현장 입장",
    textFoot:"11.21 Sat", textFootR:"20:00–01:00",
    textInkAuto:false, textColor:"#0078bf", textAccentOn:true, textAccent:"#ff48b0",
  },
  bigDots: {
    seed: 4,
    srcMode:"figure", figKind:"type", figX:50, figY:58, figSize:190, figAngle:-90, figWander:0.4,
    srcBg:"#ffffff", srcC1:"#9ad7f3",
    cell:20, shape:"circle", dotMax:1.12, dotGain:1.0, cOn:true, mOn:false, yOn:false, kOn:false,
    cInk:"#2346a8", cAng:45, paper:"#f2ede3", grainAmt:0.06,
    textOn:true, textPlace:"top", textLayout:"masthead", textFont:"grotesk",
    text:"TEXTURE\nLAB", textTop:"", textTopR:"", textSub:"종이와 잉크, 유리의 질감을 얹는 웹 작업실",
    textBody:"ktseo41.github.io/texture-lab", textFoot:"", textFootR:"",
    textInkAuto:false, textColor:"#14120f", textAccentOn:false,
  },
  speedBars: {
    seed: 12,
    srcMode:"figure", figKind:"stripes", figX:50, figY:43, figSize:34, figCount:7, figAngle:-6, figColors:3, figWander:0.25,
    srcBg:"#16110d", srcC1:"#f08a24", srcC2:"#d8402a", srcC3:"#f2c84b",
    htOn:false, grainAmt:0.22, grainChroma:0.06, grainMid:0.4,
    textOn:true, textPlace:"top", textLayout:"swiss", textFont:"condensed", textBleed:0,
    text:"심야 영사실", textTop:"16mm Film Club  No. 11", textTopR:"상영회",
    textSub:"필름으로 보는 1970년대 단편 세 편",
    textBody:"연남동 지하 영사실\n16mm 원본 필름 상영\n관람료 12,000원, 32석\n상영 후 20분 대담",
    textFoot:"12.05 Sat", textFootR:"21:30–23:40",
    textInkAuto:false, textColor:"#f1e6d0", textAccentOn:false,
  },
  // the owner's pick from the blind sheet (2026-12-15): the swiss grid over
  // the soft riso blobs of risoZine, with the gig-poster copy
  risoSwiss: {
    seed: 21,
    srcBg:"#f4efe4", srcC1:"#ff48b0", srcC2:"#3d5588", srcC3:"#f4efe4",
    blobCount:5, blobScale:75, blobIrregular:0.6, blobSoft:70,
    printMode:"riso", risoInk1:"#ff48b0", risoInk2:"#3d5588", paper:"#f4efe4", misreg:5,
    textOn:true, textPlace:"source", textLayout:"swiss", textFont:"grotesk",
    text:"Deep\nPocket", textTop:"45 RPM Night  Vol. 6", textTopR:"Euljiro",
    textSub:"토요일 밤, 7인치 판으로 트는 소울과 펑크",
    textBody:"을지로 3가 지하 1층 홀\n선곡 윤재 · 하린 · 태오\n입장 18,000원, 맥주 한 잔\n예매 없이 현장 입장",
    textFoot:"11.21 Sat", textFootR:"20:00–01:00",
    textInkAuto:false, textColor:"#3d5588", textAccentOn:true, textAccent:"#ff48b0",
  },

  // texture-first looks (2026-12-15): each puts one of the original textures
  // up front (glass, light curve, colour glow, grain gradient, CMYK, pop
  // glitch, print grunge) and takes only the composition from the reference
  // posters: a figure the texture fills (figMode mask), a shape the glass
  // bends (paint), the title as a window onto the texture (textFill), a
  // title cut out of a slab (textKnock). One texture and at most one finish
  // each. The copy is invented
  prismFlute: {
    seed:87113,
    srcBg:"#2a49b8", srcC1:"#e2a93a", srcC2:"#d8d1ba", srcC3:"#1b2a6e", blobScale:60, blobIrregular:0.4, blobSoft:45, srcContrast:20,
    figX:58, figY:34, figSize:62, figWander:0.3, figMode:"paint", figInk:"#f1e7d0",
    htOn:false,
    fgOn:true, fgWidth:34, fgIrregular:0.2, fgRefract:150, fgShade:0.4, fgDispersion:0.5, fgFrost:14, fgFade:1,
    grainAmt:0.08,
    textOn:true, textPlace:"top", textFont:"grotesk", textLayout:"band",
    text:"유리와 빛", textTop:"빛의 단면전 2026", textTopR:"10.12–11.30", textSub:"건축 유리와 색채 굴절 아카이브", textFoot:"서촌공간 2층", textFootR:"화–일 11:00–19:00",
    textColor:"#16140f", textInkAuto:false,
  },
  lensLetters: {
    seed:11,
    srcMode:"glow", srcBg:"#020205", srcC1:"#ff9a3c", srcC2:"#e04ad8", srcC3:"#2f5bff", gradAngle:90, glowY:40, glowSize:110, glowRound:0.45, glowSoft:0.55, glowWarp:0.3,
    htOn:false,
    fgOn:true, fgWidth:26, fgRefract:120, fgShade:0.45, fgDispersion:0.35, fgFrost:8, fgFade:0.6,
    grainAmt:0.12, grainChroma:0.1,
    textOn:true, textPlace:"top", textFill:"texture", textFont:"condensed", textLayout:"masthead",
    text:"SONIC\nGLASS", textSub:"제8회 서울 사운드 아트 페스티벌", textBody:"전시 · 설치 · 라이브 18팀\n전일권 45,000원", textFoot:"10.09–10.11", textFootR:"강변 라이브홀",
    textColor:"#171614", textInkAuto:false,
  },
  nocturneArc: {
    seed:9,
    srcMode:"streaks", srcBg:"#07080d", srcC1:"#f3efff", srcC2:"#5a4cf0", srcC3:"#ffae4a", gradAngle:60, streakCount:1, streakCurve:0.9, streakWidth:34, streakRainbow:0.55, streakHue:0.6,
    htOn:false,
    grainAmt:0.26, grainChroma:0.1, grainMid:0.5,
    textOn:true, textPlace:"top", textFont:"editorial", textLayout:"swiss",
    text:"After\nMidnight", textTop:"Blue Hour Press  No. 14", textTopR:"Stereo", textSub:"Sora Yoon Quartet", textBody:"Side A & B   33 1/3 rpm\n새벽 두 시의 녹음",
    textColor:"#efe6d2", textInkAuto:false,
  },
  glitchStripes: {
    seed:23,
    srcBg:"#1cc4d8", srcC1:"#c81e0a", srcC2:"#e8f8ff", srcC3:"#124a20", blobScale:70, blobIrregular:0.6, blobSoft:25, srcContrast:18, srcBright:4, posterize:5,
    figKind:"stripes", figY:76.5, figSize:20, figCount:7, figAngle:-4, figWander:0.1, figMode:"mask", figBg:"#f4efe4", figEdge:0.5,
    cell:12, shape:"diamond", dotMax:1.32, dotMin:0.03, sizeJitter:0.15, posJitter:0.1, misreg:6, turbAmt:10, turbScale:55,
    textOn:true, textPlace:"top", textFont:"condensed", textLayout:"masthead",
    text:"SEOUL\nSYNTH", textSub:"모듈러 신스와 라이브 비주얼 쇼케이스", textBody:"출연 12팀 · 성수 창고 B동\n현장 티켓 30,000원", textFoot:"09.19 Sat", textFootR:"18:00–23:30",
    textColor:"#151412", textInkAuto:false,
  },
  xeroxRiot: {
    seed:11,
    srcBg:"#d8d4c6", srcC1:"#4a4a46", srcC2:"#ece8dc", srcC3:"#8a8a82", blobScale:60, blobIrregular:0.65, blobSoft:40,
    cell:5, dotMax:1.22, sizeJitter:0.45, posJitter:0.3, roughness:0.5, cOn:false, mOn:false, yOn:false,
    fleck:0.55, dust:0.25,
    textOn:true, textPlace:"top", textFont:"grotesk", textLayout:"swiss", textKnock:true,
    text:"NOISE\nFLOOR", textTop:"인디 레이블 합동 공연", textTopR:"출연 모래시계 · 녹색전차 · 밤기차", textSub:"테이프 발매 기념", textBody:"예매 20,000원\n현장 25,000원", textFoot:"11.28 Fri", textFootR:"홍대 지하 무대",
    textColor:"#151412", textInkAuto:false,
  },
  botanicalPass: {
    seed:4,
    srcBg:"#7fbf3a", srcC1:"#1f3a1c", srcC2:"#e2c94a", srcC3:"#a8d04a", blobCount:4, blobScale:85, blobIrregular:0.75, blobSoft:90,
    figKind:"arch", figY:41, figSize:63, figWander:0, figMode:"mask", figBg:"#f3eee2", figEdge:0.4, figH:56,
    htOn:false,
    grainAmt:0.36, grainChroma:0.12,
    textOn:true, textPlace:"top", textFont:"hahmlet", textLayout:"adaptive",
    text:"초록의 온도", textTop:"No. 0412", textTopR:"2026.05.23", textSub:"식물원 야간 개장 초대권", textFoot:"온실 제2관 입장", textFootR:"19:00–22:00",
    textColor:"#1b2118", textInkAuto:false,
  },
};

// the order of the look grid: the owner's picks from the second blind sheet
// (2026-12-15) first, then the eight texture looks, then the soft riso look
// and the four older template looks. PRESETS keeps its own order, so the look
// a first visit opens with (the first key) stays printGrunge
export const PRESET_ORDER = ['prismFlute', 'lensLetters', 'nocturneArc', 'xeroxRiot', 'glitchStripes', 'botanicalPass',
  'overprint', 'bigDots', 'speedBars',
  'printGrunge', 'grainGradient', 'popGlitch', 'cleanCmyk', 'newsprint', 'fractalGlass', 'lightStreaks', 'colorGlow',
  'risoSwiss', 'lateSet', 'soulRevue', 'quietLine', 'risoZine'];
