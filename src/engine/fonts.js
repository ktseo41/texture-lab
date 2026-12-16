// webfonts for the type setups, registered lazily.
// Nothing here is fetched until a setup is first used: registerFaces() reads
// the font CSS, adds every @font-face as a FontFace under an alias (so pinned
// axis instances of one family can live side by side, and a Korean face can be
// registered a second time as "italic" so the browser never slants Hangul),
// and keeps unicode-range, so the browser downloads only the subsets the text
// needs once document.fonts.load(spec, text) asks for them.
//
// MaruBuri (the Korean face of the Modern Editorial setup) is not split into
// subsets: one weight is a 434 KB file. It is registered for Hangul only, so it
// downloads only when Editorial text actually contains Hangul.

const G = 'https://fonts.googleapis.com/css2?display=swap&family=';
const HANGUL = 'U+1100-11FF, U+3130-318F, U+A960-A97F, U+AC00-D7AF, U+D7B0-D7FF, U+FFA0-FFDC';
// MaruBuri also takes CJK punctuation (「」, 『』, ・) and full-width forms,
// which the Latin faces do not have
const KO_RANGE = HANGUL + ', U+3000-303F, U+FF01-FF60';
const MARU = 'https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-Regular.woff2';

// alias -> where its faces come from. style: register every face with this
// style instead of its own (an upright Korean face doubling as the italic).
// big: a large unsplit file, skipped for small previews (preset thumbnails)
export const FACES = {
  FrauncesSoftD: { css: G + 'Fraunces:opsz,wght,SOFT,WONK@144,800,100,1' },
  FrauncesSoftI: { css: G + 'Fraunces:ital,opsz,wght,SOFT,WONK@1,144,500,100,1' },
  FrauncesText:  { css: G + 'Fraunces:opsz,wght,SOFT@9,600,50' },
  GowunBatang:   { css: G + 'Gowun+Batang:wght@400;700' },
  GowunBatangI:  { css: G + 'Gowun+Batang:wght@400;700', style: 'italic' },
  EBGaramond:    { css: G + 'EB+Garamond:ital,wght@0,400;1,400' },
  NotoSerifKRL:  { css: G + 'Noto+Serif+KR:wght@300' },
  NotoSerifKRLI: { css: G + 'Noto+Serif+KR:wght@300', style: 'italic' },
  InstrSerif:    { css: G + 'Instrument+Serif:ital@0;1' },
  InstrSans:     { css: G + 'Instrument+Sans:wght@500' },
  MaruBuri:      { files: [{ url: MARU, weight: '400' }], range: KO_RANGE, big: true },
  MaruBuriI:     { files: [{ url: MARU, weight: '400' }], range: KO_RANGE, big: true, style: 'italic' },
  Hahmlet:       { css: G + 'Hahmlet:wght@300;500;800;900' },
  InterTight:    { css: G + 'Inter+Tight:wght@500;700;800' },
  Anton:         { css: G + 'Anton' },
  BlackHanSans:  { css: G + 'Black+Han+Sans' },
  ArchivoNarrow: { css: G + 'Archivo+Narrow:wght@500;700' },
};

const cssCache = new Map();   // url -> Promise<css text>
const registered = new Map(); // alias -> Promise<void>

function fetchCSS(url){
  if(!cssCache.has(url)) cssCache.set(url, fetch(url).then(r => {
    if(!r.ok) throw new Error('font css ' + r.status);
    return r.text();
  }));
  return cssCache.get(url);
}

function addFace(alias, src, desc){
  try{ document.fonts.add(new FontFace(alias, src, desc)); }catch(e){ console.warn(e); }
}

// register an alias's faces (once); resolves when they are added, not loaded
export function registerFace(alias){
  if(registered.has(alias)) return registered.get(alias);
  const F = FACES[alias];
  let p;
  if(!F) p = Promise.resolve();
  else if(F.files){
    for(const f of F.files){
      const desc = { weight: f.weight, style: F.style || 'normal' };
      if(F.range) desc.unicodeRange = F.range;
      addFace(alias, `url(${f.url}) format("woff2")`, desc);
    }
    p = Promise.resolve();
  } else {
    p = fetchCSS(F.css).then(css => {
      for(const m of css.matchAll(/@font-face\s*{([^}]*)}/g)){
        const b = m[1];
        const url = (b.match(/url\(([^)]+)\)\s*format\(['"]?woff2/) || [])[1];
        if(!url) continue;
        const weight = ((b.match(/font-weight:\s*([^;]+)/) || [])[1] || '400').trim();
        const style = F.style || ((b.match(/font-style:\s*([^;]+)/) || [])[1] || 'normal').trim();
        const desc = { weight, style };
        const ur = (b.match(/unicode-range:\s*([^;]+)/) || [])[1];
        if(ur) desc.unicodeRange = ur.trim();
        addFace(alias, `url(${url.replace(/['"]/g, '')}) format("woff2")`, desc);
      }
    }).catch(e => { registered.delete(alias); console.warn(e); });
  }
  registered.set(alias, p);
  return p;
}

export function isBigFace(alias){ return !!(FACES[alias] && FACES[alias].big); }
