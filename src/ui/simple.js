// simple mode: a short panel over the same params as studio mode.
// Size, look, colors and three macro sliders, the text template, one image,
// and the export bar. Everything here writes real params (P), so switching to
// studio shows the exact values, and links / JSON are the same in both modes.
// main.js owns P, undo and rendering; this module builds the DOM and calls back.

import { t } from '../i18n.js';
import { FORMATS } from '../state/formats.js';
import { PALETTES, applyPalette } from '../state/palettes.js';
import { MACRO_IDS, liveFields, anchor, applyMacro, resetMacro, macroMoved, signature } from '../state/macros.js';
import { LAYOUT_IDS, layoutSlots } from '../engine/lockup.js';
import { SETUP_IDS, typeset } from '../engine/typesets.js';
import { registerFace, isBigFace } from '../engine/fonts.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if(cls) e.className = cls;
  if(html != null) e.innerHTML = html;
  return e;
};

// small drawings of the text templates (a page with its text blocks)
const LAYOUT_ART = {
  simple: '<rect x="9" y="21" width="22" height="4.5"/><rect x="9" y="27.5" width="15" height="4.5"/>',
  album: '<rect x="5" y="5" width="12" height="1.6"/><rect x="29" y="5" width="6" height="1.6"/><rect x="5" y="8.6" width="30" height=".7"/>'
    + '<rect x="5" y="27" width="22" height="5.5"/><rect x="5" y="34" width="15" height="5.5"/><rect x="5" y="41.5" width="13" height="1.8" class="a"/>'
    + '<rect x="5" y="45.5" width="9" height="1.4"/><rect x="28" y="45.5" width="7" height="1.4"/>',
  poster: '<rect x="5" y="5" width="12" height="1.5"/><rect x="5" y="9" width="30" height="7.5"/><rect x="5" y="18" width="22" height="7.5"/><rect x="5" y="28" width="16" height="1.8" class="a"/>'
    + '<rect x="5" y="35" width="11" height="3.6"/><rect x="22" y="35" width="13" height="3.6"/><rect x="5" y="40.6" width="30" height=".7"/>'
    + '<rect x="5" y="43" width="13" height="1.2"/><rect x="22" y="43" width="13" height="1.2"/><rect x="5" y="45.6" width="11" height="1.2"/><rect x="22" y="45.6" width="10" height="1.2"/>',
  quote: '<rect x="5" y="5" width="10" height="1.5"/><path d="M5 13h3.2v3.4L6.4 19H5l1.2-2.6H5z" class="a"/>'
    + '<rect x="5" y="20.5" width="28" height="3"/><rect x="5" y="25.5" width="26" height="3"/><rect x="5" y="30.5" width="19" height="3"/>'
    + '<rect x="5" y="45" width="5" height=".7"/><rect x="12" y="44.4" width="13" height="1.6"/>',
  cover: '<rect x="14" y="5" width="12" height="1.5"/><rect x="5" y="8.6" width="30" height=".7"/>'
    + '<rect x="8" y="16" width="24" height="5.5"/><rect x="11" y="23" width="18" height="5.5"/><rect x="17.5" y="31" width="5" height=".7"/>'
    + '<rect x="12" y="34" width="16" height="1.8" class="a"/><rect x="10" y="39" width="20" height="1.1"/><rect x="12" y="41.2" width="16" height="1.1"/>'
    + '<rect x="15" y="45.5" width="10" height="1.4"/>',
  // grid templates: two sizes, the title filling the measure
  swiss: '<rect x="5" y="5" width="11" height="1.5"/><rect x="5" y="7.6" width="13" height="1.2"/>'
    + '<rect x="21" y="5" width="6" height="1.5"/><rect x="21" y="7.6" width="12" height="1.2"/><rect x="21" y="9.9" width="10" height="1.2"/>'
    + '<rect x="5" y="27" width="21" height="7"/><rect x="5" y="35.5" width="30" height="7"/>'
    + '<rect x="5" y="45" width="7" height="1.5"/><rect x="21" y="45" width="9" height="1.5"/>',
  masthead: '<rect x="5" y="4.5" width="30" height="8.5"/><rect x="23" y="15" width="12" height="1.3"/>'
    + '<rect x="5" y="42.6" width="10" height="1.5"/><rect x="5" y="45.2" width="14" height="1.2"/><rect x="21" y="42.6" width="8" height="1.5"/>',
  band: '<rect x="5" y="5" width="9" height="1.4"/><rect x="21" y="5" width="6" height="1.4"/>'
    + '<rect class="bd" x=".5" y="33" width="39" height="17.5"/>'
    + '<rect x="5" y="36" width="30" height="5.5"/><rect x="5" y="45" width="11" height="1.4"/><rect x="21" y="45" width="9" height="1.4"/>',
};

const SAMPLE = 'Ag 가';
// the type setup each template's factory look uses
const TYPE_FOR = { album: 'editorial', poster: 'soft70', quote: 'garamond', cover: 'hahmlet',
  swiss: 'grotesk', masthead: 'grotesk', band: 'condensed' };

// the colour params a palette sets (text inks aside): when they all match the
// selected look, the strip says the colours are the look's own
const COLOR_KEYS = ['srcBg', 'srcC1', 'srcC2', 'srcC3', 'srcC4', 'srcC5', 'blobColors', 'paper',
  'cInk', 'mInk', 'yInk', 'kInk', 'risoCount', 'risoInk1', 'risoInk2', 'risoInk3'];

// a switch: a checkbox drawn as a track and knob, with a 44 px hit area
function makeSwitch(cls = ''){
  const sw = el('label', 'ssw ' + cls);
  const inp = document.createElement('input');
  inp.type = 'checkbox'; inp.setAttribute('role', 'switch');
  const tr = el('span', 'ssw-track');
  tr.setAttribute('aria-hidden', 'true');
  sw.append(inp, tr);
  return { sw, inp };
}

// opts:
//   getP(), setP(Q)            the params; setP replaces them
//   base()                     the selected look's params (the reset baseline)
//   change(key)                after P changed (render, URL, undo step)
//   step(fn)                   a button action: its own undo step
//   act: { format(f), swap(), shuffle(), variations(), undo(), redo(),
//          chooseUpload(), chooseShot(), dropUpload(file), dropShot(file),
//          clearUpload(), clearShot(), hasUpload(), hasShot(), ensureTextFont() }
export function createSimple(opts){
  const { getP, setP, base, change, step, act } = opts;

  /* ---------- 1 size ---------- */
  const fmtBox = $('sFormats');
  const fmtBtns = [];
  for(const f of FORMATS){
    const b = el('button', 'sfmt');
    b.type = 'button';
    // a little page in the format's proportions, then the ratio
    const r = f.w / f.h, gw = r >= 1 ? 16 : Math.round(16 * r), gh = r >= 1 ? Math.round(16 / r) : 16;
    b.innerHTML = `<span class="sfmt-glyph" style="width:${gw}px;height:${gh}px"></span><b>${f.ratio}</b>`;
    b.addEventListener('click', () => act.format(f));
    fmtBox.appendChild(b);
    fmtBtns.push({ b, f });
  }
  const swapBtn = el('button', 'icon sswap',
    '<svg class="ico" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.6 10.8V1.6M1.4 3.8L3.6 1.4L5.8 3.8M8.4 1.2V10.4M6.2 8.2L8.4 10.6L10.6 8.2"/></svg>');
  swapBtn.type = 'button';
  swapBtn.addEventListener('click', act.swap);
  fmtBox.appendChild(swapBtn);

  /* ---------- 2 look ---------- */
  $('sShuffle').addEventListener('click', act.shuffle);
  $('sVar').addEventListener('click', act.variations);
  $('sUndo').addEventListener('click', act.undo);
  $('sRedo').addEventListener('click', act.redo);

  /* ---------- 3 colors and feel ---------- */
  const palBox = $('sPals');
  const palBtns = [];
  for(const p of PALETTES){
    const b = el('button', 'spal');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.style.setProperty('--bg', p.bg);
    b.innerHTML = `<span class="spal-cols">${p.cols.map(c => `<i style="background:${c}"></i>`).join('')}</span><span class="spal-ink" style="background:${p.ink}"></span>`;
    b.addEventListener('click', () => step(() => { setP(applyPalette(getP(), p.id)); change(); }));
    palBox.appendChild(b);
    palBtns.push({ b, p });
  }

  const macBox = $('sMacros');
  const macros = {};
  for(const id of MACRO_IDS){
    const row = el('div', 'smac');
    const lab = el('label', 'smac-lab');
    const wrap = el('span', 'smac-track');
    const inp = document.createElement('input');
    inp.type = 'range'; inp.min = -100; inp.max = 100; inp.step = 1; inp.value = 0;
    inp.id = 'smac-' + id; lab.htmlFor = inp.id;
    wrap.appendChild(inp);
    const rst = el('button', 'smac-rst', '↺');
    rst.type = 'button';
    row.append(lab, wrap, rst);
    macBox.appendChild(row);
    const m = { id, row, lab, inp, rst, A: null, sig: null };
    macros[id] = m;
    const fill = () => inp.style.setProperty('--p', (+inp.value + 100) / 2 + '%');
    m.fill = fill;
    inp.addEventListener('input', () => {
      const P = getP();
      if(!m.A) m.A = anchorOf(id, P);
      const Q = applyMacro(P, m.A, +inp.value / 100);
      m.sig = signature(id, Q);
      fill();
      setP(Q);
      change('macro');
    });
    rst.addEventListener('click', () => {
      const B = base();
      if(B) step(() => { setP(resetMacro(getP(), id, B)); change(); });
    });
  }
  function anchorOf(id, P){
    const A = anchor(id, P, base());
    // the slider shows whole steps; start exactly where it shows
    A.s0 = Math.round(A.s0 * 100) / 100;
    return A;
  }

  /* ---------- 4 text ---------- */
  const textDet = $('s-text');
  const textBody = $('sTextBody');
  const { sw: textSw, inp: textOn } = makeSwitch('shead-sw');
  textDet.querySelector('summary').appendChild(textSw);
  textOn.addEventListener('change', () => {
    const P = getP();
    P.textOn = textOn.checked;
    if(P.textOn) textDet.open = true;
    change('textOn');
  });
  // the summary toggles the section; the switch inside it does not
  textSw.addEventListener('click', e => e.stopPropagation());

  // edits in the text section turn the text on: writing is the intent
  const touchText = P => { if(!P.textOn){ P.textOn = true; } };

  const tplLab = el('div', 'slab');
  const tplBox = el('div', 'scards stpl');
  tplBox.setAttribute('role', 'radiogroup');
  const tplBtns = [];
  for(const id of LAYOUT_IDS){
    const b = el('button', 'scard');
    b.type = 'button'; b.setAttribute('role', 'radio');
    b.innerHTML = `<svg viewBox="0 0 40 51" aria-hidden="true"><rect class="pg" x=".5" y=".5" width="39" height="50"/>${LAYOUT_ART[id]}</svg><span></span>`;
    b.addEventListener('click', () => step(() => {
      const P = getP();
      touchText(P);
      P.textLayout = id;
      // a template set in one of the old single fonts gets the type setup it
      // was drawn with (as in the template looks); a chosen setup stays
      if(TYPE_FOR[id] && !SETUP_IDS.includes(P.textFont)) P.textFont = TYPE_FOR[id];
      change('textLayout');
    }));
    tplBox.appendChild(b);
    tplBtns.push({ b, id });
  }

  const typeLab = el('div', 'slab');
  const typeBox = el('div', 'scards stype');
  typeBox.setAttribute('role', 'radiogroup');
  const typeBtns = [];
  for(const id of SETUP_IDS){
    const b = el('button', 'scard');
    b.type = 'button'; b.setAttribute('role', 'radio');
    const r = typeset(id).title;
    b.innerHTML = `<span class="stype-s" style="font-weight:${r.wt};font-style:${r.style}">${SAMPLE}</span><span class="stype-n"></span>`;
    b.addEventListener('click', () => step(() => {
      const P = getP();
      touchText(P);
      P.textFont = id;
      change('textFont');
    }));
    typeBox.appendChild(b);
    typeBtns.push({ b, id, sample: b.querySelector('.stype-s') });
  }
  // the sample shows the setup's display face: its faces are registered the
  // first time the text section opens. A big unsplit face (MaruBuri) joins
  // the sample only once it is loaded anyway, so a peek costs no 430 KB
  let typeFacesAsked = false;
  function sampleFamilies(){
    for(const tb of typeBtns){
      const r = typeset(tb.id).title;
      const fams = r.fam.filter(f => !isBigFace(f) || document.fonts.check(`${r.style} ${r.wt} 20px "${f}"`, '가'));
      tb.sample.style.fontFamily = fams.map(f => `"${f}"`).join(', ') + ', serif';
    }
  }
  function askTypeFaces(){
    if(typeFacesAsked) return;
    typeFacesAsked = true;
    const aliases = new Set();
    for(const id of SETUP_IDS) for(const f of typeset(id).title.fam) if(!isBigFace(f)) aliases.add(f);
    Promise.all([...aliases].map(registerFace)).then(sampleFamilies).catch(() => {});
    sampleFamilies();
  }
  textDet.addEventListener('toggle', () => { if(textDet.open) askTypeFaces(); });

  // the template's slots: left and right parts of a line share a row
  const SLOT_ROWS = [
    { id: 'top', keys: ['textTop', 'textTopR'] },
    { id: 'main', keys: ['text'], area: 2 },
    { id: 'sub', keys: ['textSub'] },
    { id: 'body', keys: ['textBody'], area: 2 },
    { id: 'foot', keys: ['textFoot', 'textFootR'] },
  ];
  const slotBox = el('div', 'sslots');
  const slotRows = [];
  const fields = {};
  for(const r of SLOT_ROWS){
    const row = el('div', 'sslot');
    const lab = el('label', 'sslot-lab');
    const inputs = el('div', 'sslot-in' + (r.keys.length > 1 ? ' pair' : ''));
    for(const k of r.keys){
      const f = r.area ? document.createElement('textarea') : document.createElement('input');
      if(r.area) f.rows = r.area; else f.type = 'text';
      f.id = 'sf-' + k;
      f.addEventListener('input', () => {
        const P = getP();
        touchText(P);
        P[k] = f.value;
        change(k);
      });
      inputs.appendChild(f);
      fields[k] = f;
    }
    lab.htmlFor = 'sf-' + r.keys[0];
    row.append(lab, inputs);
    slotBox.appendChild(row);
    slotRows.push({ ...r, row, lab });
  }

  const placeBox = el('div', 'seg splace');
  placeBox.setAttribute('role', 'radiogroup');
  const placeBtns = [];
  for(const v of ['top', 'source']){
    const b = el('button');
    b.type = 'button'; b.dataset.v = v; b.setAttribute('role', 'radio');
    b.addEventListener('click', () => {
      const P = getP();
      if(P.textPlace === v && P.textOn) return;
      step(() => { touchText(P); P.textPlace = v; change('textPlace'); });
    });
    placeBox.appendChild(b);
    placeBtns.push(b);
  }

  const lpRow = el('div', 'sswrow');
  const lpLab = el('span', 'sswrow-lab');
  const { sw: lpSw, inp: lpOn } = makeSwitch();
  lpRow.append(lpLab, lpSw);
  lpOn.addEventListener('change', () => step(() => {
    const P = getP();
    if(lpOn.checked) touchText(P);
    P.lpOn = lpOn.checked;
    change('lpOn');
  }));

  textBody.append(tplLab, tplBox, typeLab, typeBox, slotBox, placeBox, lpRow);

  /* ---------- 5 image ---------- */
  const imgBox = $('sImage');
  const drops = {};
  for(const kind of ['source', 'shot']){
    const d = el('div', 'sdrop');
    d.dataset.kind = kind;
    const main = el('button', 'sdrop-main');
    main.type = 'button';
    main.innerHTML = kind === 'source'
      ? '<svg class="sdrop-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="2.6"/><circle cx="13" cy="6" r="1.9"/><circle cx="19" cy="6" r="1.2"/><circle cx="6" cy="13" r="1.9"/><circle cx="13" cy="13" r="1.2"/><circle cx="19" cy="13" r=".7"/><circle cx="6" cy="19.5" r="1.2"/><circle cx="13" cy="19.5" r=".7"/></svg><span><b></b><small></small></span>'
      : '<svg class="sdrop-ico" viewBox="0 0 24 24" aria-hidden="true"><path class="o" d="M2.5 2.5h19v19h-19z"/><rect x="7" y="6" width="10" height="12" rx="1.6"/></svg><span><b></b><small></small></span>';
    const x = el('button', 'sdrop-x', '✕');
    x.type = 'button'; x.hidden = true;
    d.append(main, x);
    imgBox.appendChild(d);
    main.addEventListener('click', kind === 'source' ? act.chooseUpload : act.chooseShot);
    x.addEventListener('click', kind === 'source' ? act.clearUpload : act.clearShot);
    // drop a file on either half: the half decides what it becomes
    d.addEventListener('dragover', e => {
      if(![...(e.dataTransfer?.types || [])].includes('Files')) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      d.classList.add('over');
    });
    d.addEventListener('dragleave', e => { if(!d.contains(e.relatedTarget)) d.classList.remove('over'); });
    d.addEventListener('drop', e => {
      d.classList.remove('over');
      const f = [...(e.dataTransfer?.files || [])].find(x => x.type.startsWith('image/'));
      if(!f) return;
      e.preventDefault();
      e.stopPropagation();
      (kind === 'source' ? act.dropUpload : act.dropShot)(f);
    });
    drops[kind] = { d, main, x };
  }

  /* ---------- sync: everything follows P ---------- */
  let lastTextOn = null;
  const focused = n => document.activeElement === n;
  const sameKeys = (P, Q) => Object.keys(Q).every(k => P[k] === Q[k]);

  function sync(P){
    // 1 size
    let fmtOn = null;
    for(const { b, f } of fmtBtns){
      const on = f.w === P.width && f.h === P.height;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if(on) fmtOn = f;
    }
    $('sSizeMeta').textContent = (fmtOn ? t('fmt.' + fmtOn.id) + ' · ' : '') + `${P.width}×${P.height}`;

    // 3 palettes: a palette is "on" when applying it would change nothing
    let palOn = null;
    for(const { b, p } of palBtns){
      const on = sameKeys(P, applyPalette(P, p.id));
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      if(on) palOn = p;
    }
    const B = base();
    const lookColors = B && COLOR_KEYS.every(k => P[k] === B[k]);
    $('sPalMeta').textContent = t(palOn ? 'pal.' + palOn.id : lookColors ? 'pal.look' : 'pal.custom');

    // macros: re-read the position when the fields moved behind the slider
    for(const m of Object.values(macros)){
      const live = liveFields(m.id, P).length > 0;
      m.row.classList.toggle('dim', !live);
      m.inp.disabled = !live;
      const sig = signature(m.id, P);
      if(sig !== m.sig){
        m.sig = sig;
        m.A = live ? anchorOf(m.id, P) : null;
        m.inp.value = m.A ? Math.round(m.A.s0 * 100) : 0;
        m.fill();
      }
      m.rst.style.visibility = live && B && macroMoved(m.id, P, B) ? 'visible' : 'hidden';
    }

    // 4 text
    if(P.textOn !== lastTextOn){
      if(lastTextOn !== null || P.textOn) textDet.open = P.textOn;
      lastTextOn = P.textOn;
    }
    textOn.checked = P.textOn;
    textDet.classList.toggle('off', !P.textOn);
    if(textDet.open) askTypeFaces();
    for(const { b, id } of tplBtns){
      const on = P.textLayout === id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    }
    let typeOn = false;
    for(const { b, id } of typeBtns){
      const on = P.textFont === id;
      typeOn ||= on;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    }
    typeLab.dataset.cur = typeOn ? '' : t('s.typeOther').replace('{name}', t('opt.textFont.' + P.textFont));
    const slots = layoutSlots(P.textLayout);
    for(const r of slotRows){
      const show = r.keys.some(k => slots.includes(k));
      r.row.hidden = !show;
      for(const k of r.keys){
        const f = fields[k];
        f.hidden = !slots.includes(k);
        if(!focused(f) && f.value !== P[k]) f.value = P[k];
      }
      r.row.querySelector('.sslot-in').classList.toggle('pair', r.keys.filter(k => slots.includes(k)).length > 1);
    }
    // the simple block calls its one field "text"; templates call it the main text
    slotRows[1].lab.textContent = t(P.textLayout === 'simple' ? 's.slot.text' : 's.slot.main');
    for(const b of placeBtns){
      const on = P.textPlace === b.dataset.v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    }
    lpOn.checked = P.lpOn;
    $('sTextMeta').textContent = P.textOn ? t('layoutShort.' + P.textLayout) : '';

    // 5 image
    const up = act.hasUpload(), sh = act.hasShot();
    const srcOn = up && P.srcMode === 'image', shotOn = sh && P.shotOn;
    drops.source.d.classList.toggle('on', srcOn);
    drops.shot.d.classList.toggle('on', shotOn);
    drops.source.x.hidden = !up;
    drops.shot.x.hidden = !sh;
    label();
  }

  /* ---------- language ---------- */
  function label(){
    for(const { b, f } of fmtBtns){
      b.title = `${t('fmt.' + f.id)} · ${f.w}×${f.h}`;
      b.setAttribute('aria-label', b.title);
    }
    swapBtn.title = t('title.swap');
    swapBtn.setAttribute('aria-label', swapBtn.title);
    for(const { b, p } of palBtns){
      b.title = t('pal.' + p.id);
      b.setAttribute('aria-label', b.title);
    }
    for(const m of Object.values(macros)){
      m.lab.textContent = t('macro.' + m.id);
      m.row.title = t(m.inp.disabled ? 'title.macroNone' : 'title.macro.' + m.id);
      m.rst.title = t('title.macroReset');
      m.rst.setAttribute('aria-label', m.rst.title);
    }
    textSw.title = t('textOn');
    textOn.setAttribute('aria-label', t('textOn'));
    tplLab.textContent = t('textLayout');
    for(const { b, id } of tplBtns){
      b.querySelector('span').textContent = t('layoutShort.' + id);
      b.title = t('opt.textLayout.' + id);
    }
    typeLab.textContent = t('s.type');
    for(const { b, id } of typeBtns){
      b.querySelector('.stype-n').textContent = t('setupShort.' + id);
      b.title = t('opt.textFont.' + id);
    }
    for(const r of slotRows){
      if(r.id !== 'main') r.lab.textContent = t('s.slot.' + r.id);
      if(r.keys.length > 1){
        fields[r.keys[0]].placeholder = t('s.slot.left');
        fields[r.keys[1]].placeholder = t('s.slot.right');
      }
    }
    fields.textSub.placeholder = t('s.slot.subPh');
    for(const b of placeBtns) b.textContent = t('s.place.' + b.dataset.v);
    placeBox.title = t('hint.textPlace');
    lpLab.textContent = t('lpOn');
    lpRow.title = t('hint.lpOn');
    lpOn.setAttribute('aria-label', t('lpOn'));
    for(const [kind, { main, x }] of Object.entries(drops)){
      main.querySelector('b').textContent = t('s.img.' + kind);
      main.querySelector('small').textContent = t('s.img.' + kind + 'Sub');
      main.title = t('title.img.' + kind);
      x.title = t(kind === 'source' ? 'title.clearUpload' : 'title.clearShot');
      x.setAttribute('aria-label', x.title);
    }
  }

  return { sync, label };
}
