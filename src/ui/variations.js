// variations sheet: a 3×3 grid of nearby designs laid over the stage.
// The middle tile is the current design; the other eight are mutations
// (state/mutate.js) drawn one by one, each shown as soon as it is done.
// Text and screenshot stay in every tile so the whole composition is judged.

import { mutate, numericDefs, VARY_SECTIONS } from '../state/mutate.js';
import { setSeg } from './controls.js';
import { renderThumb, yieldFrame } from './thumbs.js';
import { t } from '../i18n.js';

const SECTION_LABEL = {
  'g-source': 'sec.source', 'g-halftone': 'sec.halftone', 'g-glass': 'sec.glass',
  'g-grunge': 'sec.grunge', 'g-grain': 'sec.grain',
};
const CENTER = 4;
const PREF_KEY = 'texlab-variations';

export function createVariations({ getP, onAdopt, activeSection, onOpenChange }){
  const sheet = document.getElementById('varSheet');
  const grid = document.getElementById('varGrid');
  const modeBox = document.getElementById('varMode');
  const sectionSel = document.getElementById('varSection');
  const sectionWrap = document.getElementById('varSectionWrap');
  const lockColors = document.getElementById('lockColors');
  const lockSeed = document.getElementById('lockSeed');
  const foot = sheet.querySelector('.vs-foot');

  let prefs = { mode: 'seed', keepColors: false, keepSeed: false };
  try{ Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY)) || {}); }catch{}
  const savePrefs = () => { try{ localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); }catch{} };

  let gen = 0;
  let variants = [];
  let opener = null;
  let section = 'g-source';

  function isOpen(){ return !sheet.hidden; }

  function liveSections(P){
    return VARY_SECTIONS.filter(g => numericDefs(P, g).length);
  }

  function fillSections(){
    const P = getP();
    const live = liveSections(P);
    if(!live.includes(section)) section = live[0] || 'g-source';
    sectionSel.innerHTML = '';
    for(const g of live){
      const o = document.createElement('option');
      o.value = g; o.textContent = t(SECTION_LABEL[g]);
      sectionSel.appendChild(o);
    }
    sectionSel.value = section;
  }

  // which options apply to the chosen mode; the rest are shown but switched off
  function syncOptions(){
    setSeg(modeBox, prefs.mode);
    for(const b of modeBox.children) b.setAttribute('aria-checked', b.dataset.v === prefs.mode ? 'true' : 'false');
    const nudge = prefs.mode === 'nudge', shake = prefs.mode === 'shake';
    sectionWrap.classList.toggle('off', !nudge);
    sectionSel.disabled = !nudge;
    for(const [box, on] of [[lockColors, shake], [lockSeed, shake]]){
      box.disabled = !on;
      box.closest('label').classList.toggle('off', !on);
    }
    lockColors.checked = prefs.keepColors;
    lockSeed.checked = prefs.keepSeed;
  }

  function tileWidth(){
    const P = getP();
    const r = grid.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 10;
    const a = P.width / P.height;
    const w = Math.min((r.width - 2 * gap) / 3, (r.height - 2 * gap) / 3 * a);
    return Math.max(40, Math.floor(w));
  }
  function layout(){
    grid.style.setProperty('--tw', tileWidth() + 'px');
  }

  async function roll(){
    const g = ++gen;
    fillSections();
    const P = getP();
    const opts = { section, keepColors: prefs.keepColors, keepSeed: prefs.keepSeed };
    variants = [];
    for(let i = 0; i < 9; i++) variants.push(i === CENTER ? { ...P } : mutate(P, prefs.mode, opts));
    layout();
    const tw = tileWidth();
    grid.innerHTML = '';
    const tiles = variants.map((v, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'vtile' + (i === CENTER ? ' current' : '');
      b.style.aspectRatio = `${P.width} / ${P.height}`;
      b.setAttribute('aria-label', i === CENTER ? t('var.current') : t('var.tile').replace('{n}', i < CENTER ? i + 1 : i));
      if(i === CENTER){
        const tag = document.createElement('span');
        tag.className = 'vt-tag'; tag.textContent = t('var.current');
        b.appendChild(tag);
      }
      b.addEventListener('click', () => {
        if(i === CENTER){ close(); return; }
        if(!b.classList.contains('ready')) return;
        onAdopt(variants[i]);
        close();
      });
      grid.appendChild(b);
      return b;
    });
    foot.dataset.time = '';
    const t0 = performance.now();
    // the current design first, then the rest in reading order
    const order = [CENTER, 0, 1, 2, 3, 5, 6, 7, 8];
    for(const i of order){
      await yieldFrame();
      if(g !== gen || !isOpen()) return;
      try{
        const cv = renderThumb(variants[i], tw, document.createElement('canvas'));
        tiles[i].prepend(cv);
        tiles[i].classList.add('ready');
      }catch(err){ console.warn(err); }
    }
    const ms = Math.round(performance.now() - t0);
    foot.dataset.time = `${ms} ms`;
    sheet.dataset.lastMs = ms;
  }

  function open(){
    if(isOpen()){ roll(); return; }
    opener = document.activeElement;
    const a = activeSection();
    if(a) section = a;
    fillSections();
    syncOptions();
    sheet.hidden = false;
    onOpenChange(true);
    roll().then(() => {});
    requestAnimationFrame(() => { const f = grid.querySelector('.vtile'); if(f) f.focus({ preventScroll: true }); });
  }

  function close(){
    if(!isOpen()) return;
    gen++;
    sheet.hidden = true;
    grid.innerHTML = '';
    onOpenChange(false);
    if(opener && opener.focus) opener.focus({ preventScroll: true });
  }

  for(const b of modeBox.children){
    b.setAttribute('role', 'radio');
    b.addEventListener('click', () => {
      prefs.mode = b.dataset.v; savePrefs();
      syncOptions(); roll();
    });
  }
  sectionSel.addEventListener('change', () => { section = sectionSel.value; roll(); });
  lockColors.addEventListener('change', () => { prefs.keepColors = lockColors.checked; savePrefs(); roll(); });
  lockSeed.addEventListener('change', () => { prefs.keepSeed = lockSeed.checked; savePrefs(); roll(); });
  document.getElementById('varReroll').addEventListener('click', () => roll());
  document.getElementById('varClose').addEventListener('click', close);
  document.addEventListener('keydown', e => {
    if(!isOpen()) return;
    if(e.key === 'Escape'){ e.preventDefault(); close(); }
  });
  new ResizeObserver(() => { if(isOpen()) layout(); }).observe(sheet);

  return {
    open, close, isOpen,
    relabel(){
      if(!isOpen()) return;
      fillSections();
      for(const [i, b] of [...grid.children].entries()){
        b.setAttribute('aria-label', i === CENTER ? t('var.current') : t('var.tile').replace('{n}', i < CENTER ? i + 1 : i));
        const tag = b.querySelector('.vt-tag');
        if(tag) tag.textContent = t('var.current');
      }
    },
  };
}
