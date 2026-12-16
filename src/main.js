import './styles/base.css';
import './styles/themes.css';

import { DEFAULTS, PRESETS, PRESET_ORDER, CONTENT_KEYS } from './state/params.js';
import { FORMATS, EXPORT_SCALES, MAX_SIDE, MAX_AREA, guideKind, SAFE_ZONES } from './state/formats.js';
import { readURL, scheduleURLUpdate, shareURL } from './state/url.js';
import { exportPresetJSON, importPresetJSON } from './state/presetIO.js';
import { render, renderExport } from './engine/pipeline.js';
import { outputSize } from './engine/scale.js';
import { setUploadedImage, clearUploadedImage, hasUploadedImage, bumpFontGen } from './engine/source.js';
import { setShotImage, clearShotImage, hasShotImage, shotBox } from './engine/overlay.js';
import { textBox, textFit } from './engine/text.js';
import { ensureFonts } from './engine/fontload.js';
import { SLOT_KEYS } from './engine/lockup.js';
import { buildControls, syncUI, setSeg, updateVisibility, relabelControls, updateDirty, groupOf } from './ui/controls.js';
import { createHistory } from './state/history.js';
import { createPresetGrid } from './ui/presetGrid.js';
import { PICKER_GROUPS } from './state/pickerGroups.js';
import { createVariations } from './ui/variations.js';
import { VARY_SECTIONS, mutate } from './state/mutate.js';
import { createSimple } from './ui/simple.js';
import { t, initLang, setLang, getLang, applyStatic } from './i18n.js';

let P = { ...DEFAULTS };
// the selected preset ('printGrunge' | 'u:<name>'): the reset baseline
let currentPreset = '';

const view = document.getElementById('view');
const busy = document.getElementById('busy');
const statSize = document.getElementById('stat-size');
const statSeed = document.getElementById('stat-seed');
const statTime = document.getElementById('stat-time');

/* ---------- render scheduling ---------- */
let pending = false;
let exporting = false;
let firstFrame = false;
let lastViewW = 0, lastViewH = 0;
function requestRender(){
  if(pending) return;
  pending = true;
  if(firstFrame) busy.classList.add('on');
  requestAnimationFrame(() => {
    setTimeout(() => {
      const t0 = performance.now();
      // a failed render must not leave the scheduler stuck on "rendering"
      try{
        render(P, view);
        statTime.textContent = `${Math.round(performance.now() - t0)} ms`;
        statSize.textContent = `${P.width}×${P.height}`;
        statSeed.textContent = `SEED ${P.seed}`;
      }catch(err){
        console.error(err);
      }finally{
        pending = false;
        if(!firstFrame){
          firstFrame = true;
          stage.classList.remove('loading');
        }
        if(!exporting) busy.classList.remove('on');
        if(view.width !== lastViewW || view.height !== lastViewH){
          lastViewW = view.width; lastViewH = view.height;
          placeOverlay();
        } else if(hoverTarget){
          drawHoverBox();
        }
      }
    }, 0);
  });
}

/* ---------- stage: fit <-> actual size ----------
   mobile: tap the preview (as before). desktop: the 100% button, so a click
   on the canvas stays free for dragging text and the screenshot */
const stage = document.getElementById('stage');
const zoomInfo = document.getElementById('zoomInfo');
const zoomText = document.getElementById('zoomText');
const zoomBtn = document.getElementById('zoomBtn');
const mobileMQ = window.matchMedia('(max-width: 768px)');

function updateZoomInfo(){
  if(!view.width) return;
  const pct = Math.round(view.clientWidth / view.width * 100);
  zoomText.textContent = `${view.width}×${view.height} · ${pct}%`;
  zoomBtn.textContent = stage.classList.contains('actual') ? t('stage.zoomFit') : t('stage.zoom100');
}
new ResizeObserver(() => { updateZoomInfo(); placeOverlay(); }).observe(view);

// the stage tools are fixed (they must not scroll away at 100%): pin them to the stage's right edge
const stageTools = document.getElementById('stageTools');
new ResizeObserver(() => {
  stageTools.style.right = (window.innerWidth - stage.getBoundingClientRect().right + 14) + 'px';
  placeOverlay();
}).observe(stage);

// fx, fy: the spot (0..1 of the canvas) to keep centered when going to actual size
function setActual(on, fx = 0.5, fy = 0.5){
  stage.classList.toggle('actual', on);
  if(on){
    stage.scrollLeft = view.offsetLeft + fx * view.offsetWidth - stage.clientWidth / 2;
    stage.scrollTop = view.offsetTop + fy * view.offsetHeight - stage.clientHeight / 2;
  }
  updateZoomInfo();
  placeOverlay();
}

let suppressClick = false;
function togglePreview(e){
  if(!mobileMQ.matches) return;
  if(suppressClick){ suppressClick = false; return; }
  const r = view.getBoundingClientRect();
  const clamp01 = n => Math.min(1, Math.max(0, n));
  setActual(!stage.classList.contains('actual'),
    clamp01((e.clientX - r.left) / r.width), clamp01((e.clientY - r.top) / r.height));
}
view.addEventListener('click', togglePreview);
zoomInfo.addEventListener('click', togglePreview);
zoomBtn.addEventListener('click', () => setActual(!stage.classList.contains('actual')));
mobileMQ.addEventListener('change', () => { if(!mobileMQ.matches) setActual(false); });

// first render can race webfont loading — re-render text with the real font
document.fonts.ready.then(() => { bumpFontGen(); requestRender(); });

// canvas text only uses a webfont that is already loaded, and the Korean /
// Japanese faces come in subsets: load exactly the glyphs the text needs.
// A type setup's faces are fetched the first time it is used (engine/fonts.js)
function ensureTextFont(){
  if(!P.textOn) return;
  ensureFonts(P).then(fresh => {
    if(fresh){ bumpFontGen(); requestRender(); }
  }).catch(() => {});
}

/* ---------- on-screen overlay: guides + drag outline (never exported) ---------- */
const overlay = document.getElementById('overlay');
const guidesSvg = document.getElementById('guides');
const hoverBox = document.getElementById('hoverBox');
const guidesBtn = document.getElementById('guidesBtn');
const guidePick = document.getElementById('guidePick');
let showGuides = false;
try{ showGuides = localStorage.getItem('texlab-guides') === '1'; }catch{}
let hoverTarget = null;   // 'text' | 'shot' | null

const SVGNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs, text){
  const el = document.createElementNS(SVGNS, tag);
  for(const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if(text) el.textContent = text;
  return el;
}

let guidesKey = '';
// the place picked per kind of size (9:16, feed, ...), remembered in this browser
const pickedPlace = kind => { try{ return localStorage.getItem('texlab-guide-' + kind) || ''; }catch{ return ''; } };
function placesFor(kind){ return SAFE_ZONES[kind] || []; }
function currentPlace(kind){
  const list = placesFor(kind), id = pickedPlace(kind);
  if(id === 'none') return null;
  return list.find(p => p.id === id) || list[0] || null;
}
// fill the picker with the places that fit the current size
function syncGuidePick(){
  const kind = guideKind(P.width, P.height), list = placesFor(kind);
  guidePick.hidden = !showGuides || !list.length;
  if(guidePick.hidden) return;
  const cur = currentPlace(kind);
  guidePick.replaceChildren(...list.map(p => new Option(t('p.' + p.id), p.id)), new Option(t('guide.none'), 'none'));
  guidePick.value = cur ? cur.id : 'none';
}
guidePick.addEventListener('change', () => {
  try{ localStorage.setItem('texlab-guide-' + guideKind(P.width, P.height), guidePick.value); }catch{}
  guidesKey = '';
  drawGuides();
});

function drawGuides(cw = view.clientWidth){
  const kind = guideKind(P.width, P.height);
  const key = (!showGuides || !cw) ? 'off' : `${P.width}x${P.height}|${cw}|${getLang()}|${pickedPlace(kind)}`;
  if(key === guidesKey) return;
  guidesKey = key;
  syncGuidePick();
  guidesSvg.replaceChildren();
  guidesSvg.style.display = showGuides && cw ? '' : 'none';
  if(!showGuides || !cw) return;
  const W = P.width, H = P.height;
  const u = W / cw;                             // design px per screen px
  guidesSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const line = (x1, y1, x2, y2, dash) => {
    // dark under-stroke + yellow stroke: readable on light and dark textures
    guidesSvg.append(svgEl('line', { x1, y1, x2, y2, class: 'g-under' }));
    guidesSvg.append(svgEl('line', { x1, y1, x2, y2, class: dash ? 'g-line dash' : 'g-line' }));
  };
  const rect = (x, y, w, h, cls) => guidesSvg.append(svgEl('rect', { x, y, width: w, height: h, class: cls }));
  // labels shrink (down to 8 screen px) so they stay inside their box on a phone
  const label = (x, y, txt, maxW = W - 2 * x) => {
    const el = svgEl('text', {
      x, y, 'font-size': 11 * u, 'text-anchor': 'start', class: 'g-label',
      'stroke-width': 3 * u,
    }, txt);
    guidesSvg.append(el);
    const len = el.getComputedTextLength();
    if(len > maxW) el.setAttribute('font-size', Math.max(8 * u, 11 * u * maxW / len));
  };
  // thirds and center lines for every format
  for(const f of [1 / 3, 2 / 3]){ line(W * f, 0, W * f, H, true); line(0, H * f, W, H * f, true); }
  line(W / 2, 0, W / 2, H); line(0, H / 2, W, H / 2);

  const place = currentPlace(kind);
  if(!place) return;
  const pad = 8 * u;
  for(const z of place.zones || []){
    const x = z.x * W, y = z.y * H, w = z.w * W, h = z.h * H;
    rect(x, y, w, h, 'g-zone');
    if(!z.label) continue;
    // a band at the top is labelled along its lower edge, any other zone along its upper edge
    const ly = z.y === 0 ? y + h - pad : y + pad + 11 * u;
    label(x + pad, ly, t(z.label), w - 2 * pad);
  }
  if(place.crop){
    // the window a feed or grid shows, centered
    const r = place.crop.r;
    const cw2 = Math.min(W, H * r), ch = Math.min(H, W / r);
    const x = (W - cw2) / 2, y = (H - ch) / 2;
    // shade what gets cut off, then outline what stays
    if(y > 0){ rect(0, 0, W, y, 'g-zone'); rect(0, H - y, W, y, 'g-zone'); }
    if(x > 0){ rect(0, 0, x, H, 'g-zone'); rect(W - x, 0, x, H, 'g-zone'); }
    rect(x, y, cw2, ch, 'g-frame');
    label(x + pad, y + pad + 11 * u, t(place.crop.label), cw2 - 2 * pad);
  }
  if(place.margin){
    const m = Math.min(W, H) * place.margin;
    rect(m, m, W - 2 * m, H - 2 * m, 'g-frame');
    label(m + pad, m + pad + 11 * u, t('guide.margin') + ' ' + Math.round(place.margin * 100) + '%');
  }
}

function drawHoverBox(cw = view.clientWidth){
  const b = hoverTarget === 'text' ? textBox(P) : hoverTarget === 'shot' ? shotBox(P) : null;
  if(!b || !cw){ hoverBox.style.display = 'none'; return; }
  const s = cw / P.width;
  Object.assign(hoverBox.style, {
    display: 'block',
    left: b.x * s + 'px', top: b.y * s + 'px', width: b.w * s + 'px', height: b.h * s + 'px',
  });
}

// keep the overlay exactly over the canvas content box (scrolls with the stage)
let overlayBoxKey = '';
function placeOverlay(){
  const l = view.offsetLeft + view.clientLeft;
  const tp = view.offsetTop + view.clientTop;
  const cw = view.clientWidth, ch = view.clientHeight;
  const boxKey = `${l},${tp},${cw},${ch}`;
  if(boxKey !== overlayBoxKey){
    overlayBoxKey = boxKey;
    Object.assign(overlay.style, {
      left: l + 'px', top: tp + 'px', width: cw + 'px', height: ch + 'px',
    });
  }
  drawGuides(cw);
  drawHoverBox(cw);
}

function setGuides(on){
  showGuides = on;
  guidesBtn.classList.toggle('on', on);
  guidesKey = '';
  try{ localStorage.setItem('texlab-guides', on ? '1' : '0'); }catch{}
  placeOverlay();
}
guidesBtn.addEventListener('click', () => setGuides(!showGuides));
guidesBtn.classList.toggle('on', showGuides);

/* ---------- drag text / screenshot on the canvas ---------- */
function toDesign(e){
  const r = view.getBoundingClientRect();
  const left = r.left + view.clientLeft, top = r.top + view.clientTop;
  return {
    x: (e.clientX - left) / view.clientWidth * P.width,
    y: (e.clientY - top) / view.clientHeight * P.height,
  };
}

// topmost first: text sits above the screenshot when it is on top
function hitTest(pt){
  const slack = 6 * P.width / Math.max(1, view.clientWidth);  // 6 screen px
  const inside = b => b && pt.x >= b.x - slack && pt.x <= b.x + b.w + slack
    && pt.y >= b.y - slack && pt.y <= b.y + b.h + slack;
  const tb = textBox(P), sb = shotBox(P);
  if(P.textPlace === 'top' && inside(tb)) return 'text';
  if(inside(sb)) return 'shot';
  if(inside(tb)) return 'text';
  return null;
}

let drag = null;
const DRAG_KEYS = { text: ['textX', 'textY'], shot: ['shotX', 'shotY'] };
const round1 = v => Math.round(v * 10) / 10;

view.addEventListener('pointerdown', e => {
  if(e.button !== 0 || exporting) return;
  // in actual-size view a finger pans the stage instead
  if(e.pointerType === 'touch' && stage.classList.contains('actual')) return;
  const pt = toDesign(e);
  const target = hitTest(pt);
  if(!target) return;
  const [kx, ky] = DRAG_KEYS[target];
  drag = { target, id: e.pointerId, sx: pt.x, sy: pt.y, ox: P[kx], oy: P[ky], moved: false, cx: e.clientX, cy: e.clientY };
  view.setPointerCapture(e.pointerId);
  hoverTarget = target;
  drawHoverBox();
});

view.addEventListener('pointermove', e => {
  if(drag && e.pointerId === drag.id){
    if(!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 4) return;
    drag.moved = true;
    const pt = toDesign(e);
    const [kx, ky] = DRAG_KEYS[drag.target];
    P[kx] = round1(Math.min(100, Math.max(0, drag.ox + (pt.x - drag.sx) / P.width * 100)));
    P[ky] = round1(Math.min(100, Math.max(0, drag.oy + (pt.y - drag.sy) / P.height * 100)));
    syncUI(P, [kx, ky]);
    requestRender();
    return;
  }
  if(e.pointerType !== 'mouse') return;
  const target = hitTest(toDesign(e));
  view.style.cursor = target ? 'move' : '';
  if(target !== hoverTarget){ hoverTarget = target; drawHoverBox(); }
});

function endDrag(e){
  if(!drag || e.pointerId !== drag.id) return;
  const moved = drag.moved;
  drag = null;
  if(view.hasPointerCapture(e.pointerId)) view.releasePointerCapture(e.pointerId);
  if(e.pointerType !== 'mouse'){ hoverTarget = null; drawHoverBox(); }
  if(moved){
    suppressClick = true;              // a drag is not a tap-to-zoom
    setTimeout(() => { suppressClick = false; }, 0);
    onParamChange();
  }
}
view.addEventListener('pointerup', endDrag);
view.addEventListener('pointercancel', endDrag);
view.addEventListener('pointerleave', () => {
  if(drag) return;
  hoverTarget = null; view.style.cursor = ''; drawHoverBox();
});

/* ---------- user presets (localStorage) ---------- */
const USER_PRESET_KEY = 'texlab-userpresets';
function loadUserPresets(){
  try{ return JSON.parse(localStorage.getItem(USER_PRESET_KEY)) || {}; }catch{ return {}; }
}
function saveUserPresets(u){
  try{ localStorage.setItem(USER_PRESET_KEY, JSON.stringify(u)); }catch{}
}
// select option values: factory = preset id, user = 'u:' + name
function resolvePreset(v){
  if(v && v.startsWith('u:')) return loadUserPresets()[v.slice(2)] || {};
  return PRESETS[v] || {};
}

function baselineOf(){
  return { ...DEFAULTS, ...resolvePreset(currentPreset) };
}

// the section the user touched last: what "shape a little" varies
let lastSection = null;

function onParamChange(key){
  if(typeof key === 'string'){
    const g = groupOf(key);
    if(VARY_SECTIONS.includes(g)) lastSection = g;
  }
  scheduleURLUpdate(P, currentPreset);
  if(key === 'exportScale'){
    syncCanvasExtras();
    simple.sync(P);
    if(!restoring) scheduleCommit();
    return;
  }
  updateVisibility(P);
  const base = baselineOf();
  updateDirty(P, base);
  simple.sync(P);
  presetGrid.setModified(Object.keys(DEFAULTS).some(k => !CONTENT_KEYS.includes(k) && P[k] !== base[k]));
  presetGrid.maybeRefresh();
  syncCanvasExtras();
  ensureTextFont();
  updateTextFitNote();
  requestRender();
  if(!restoring) scheduleCommit();
}

// fold sections whose feature is inactive in the current state. On first
// load the source and screenshot sections fold too (studio opens with size,
// look and the effects that are on)
function updateSections(P, first = false){
  const open = {
    'g-halftone': P.htOn,
    'g-glass': P.fgOn,
    'g-grunge': P.fleck > 0 || P.dust > 0,
    'g-grain': P.grainAmt > 0,
    'g-text': P.textOn,
  };
  if(first){
    open['g-source'] = P.srcMode === 'image';
    open['g-shot'] = P.shotOn;
  }
  for(const [gid, on] of Object.entries(open)){
    document.getElementById(gid).closest('details').open = on;
  }
}

/* ---------- undo / redo ----------
   A step ends when a drag is released, after a pause in typing or keyboard
   nudging, or right away for buttons (preset, SEED, RESET, a variation).
   Snapshots are whole states; identical ones are skipped. */
const history = createHistory(50);
const undoBtn = document.getElementById('undo');
const redoBtn = document.getElementById('redo');
const sUndo = document.getElementById('sUndo');
const sRedo = document.getElementById('sRedo');
let restoring = false;
let commitTimer = null;
let pointerHeld = false;
let commitOnRelease = false;
const snapshot = () => ({ P, ps: currentPreset });

function updateUndoButtons(){
  undoBtn.disabled = sUndo.disabled = !history.canUndo();
  redoBtn.disabled = sRedo.disabled = !history.canRedo();
}
function commitNow(){
  clearTimeout(commitTimer);
  commitOnRelease = false;
  history.commit(snapshot());
  updateUndoButtons();
}
function scheduleCommit(){
  clearTimeout(commitTimer);
  // mid-drag (slider, canvas, color picker): one step, closed on release
  if(pointerHeld){ commitOnRelease = true; return; }
  commitTimer = setTimeout(commitNow, 650);
}
// a button action: close the step in progress first, so it stays its own step
function step(fn){
  commitNow();
  fn();
  commitNow();
}
window.addEventListener('pointerdown', e => {
  if(e.button !== 0) return;
  const el = e.target;
  if(el instanceof Element && (el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type === 'color'))) return;
  pointerHeld = true;
}, true);
const release = () => {
  if(!pointerHeld && !commitOnRelease) return;
  pointerHeld = false;
  // after the input / change events that the release itself fires
  if(commitOnRelease) setTimeout(commitNow, 0);
};
window.addEventListener('pointerup', release, true);
window.addEventListener('pointercancel', release, true);
window.addEventListener('blur', release);
window.addEventListener('contextmenu', release, true);

function restore(s){
  if(!s) return;
  clearTimeout(commitTimer);
  restoring = true;
  try{
    P = { ...s.P };
    currentPreset = s.ps;
    presetGrid.setValue(currentPreset);
    syncUI(P);
    onParamChange();
  }finally{ restoring = false; }
  updateUndoButtons();
}
function undo(){ commitNow(); restore(history.undo()); }
function redo(){ commitNow(); restore(history.redo()); }
undoBtn.addEventListener('click', undo);
redoBtn.addEventListener('click', redo);

// fields with their own text undo keep it: the shortcut only acts elsewhere
function typingTarget(el){
  if(!el) return false;
  if(el.isContentEditable || el.tagName === 'TEXTAREA') return true;
  return el.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'color', 'button', 'file'].includes(el.type);
}
document.addEventListener('keydown', e => {
  if(!(e.metaKey || e.ctrlKey) || e.altKey) return;
  const k = e.key.toLowerCase();
  const isUndo = k === 'z' && !e.shiftKey;
  const isRedo = (k === 'z' && e.shiftKey) || (k === 'y' && e.ctrlKey && !e.metaKey);
  if(!isUndo && !isRedo) return;
  if(typingTarget(document.activeElement) || variations.isOpen()) return;
  e.preventDefault();
  isUndo ? undo() : redo();
});

/* ---------- controls ---------- */
initLang();
buildControls(() => P, onParamChange, baselineOf);
applyStatic();

// shown under the text size when a line was too wide and the block shrank
const fitNote = document.createElement('div');
fitNote.className = 'hint fitnote';
fitNote.hidden = true;
{
  const sizeRow = document.querySelector('#g-text .row[data-k="textSize"]');
  const after = sizeRow.nextElementSibling?.classList.contains('hint') ? sizeRow.nextElementSibling : sizeRow;
  after.after(fitNote);
}
function updateTextFitNote(){
  const f = textFit(P);
  fitNote.hidden = !(P.textOn && f < 0.995);
  if(!fitNote.hidden) fitNote.textContent = t('note.textFit').replace('{p}', Math.round(f * 100));
}

/* ---------- format chips (canvas section) ---------- */
function pickFormat(f){
  const sizeChanged = P.width !== f.w || P.height !== f.h;
  P.width = f.w; P.height = f.h; P.exportScale = f.scale;
  syncUI(P, ['width', 'height']);
  onParamChange(sizeChanged ? undefined : 'exportScale');
}
function swapSize(){
  [P.width, P.height] = [P.height, P.width];
  syncUI(P, ['width', 'height']);
  onParamChange();
}
const formatsBox = document.getElementById('formats');
const fmtBtns = [];
for(const f of FORMATS){
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'fmt';
  b.innerHTML = `<b>${f.ratio}</b><span></span>`;
  b.addEventListener('click', () => pickFormat(f));
  formatsBox.appendChild(b);
  fmtBtns.push({ b, f });
}
// swap orientation sits in the width row, between the two size fields
const swapBtn = document.createElement('button');
swapBtn.type = 'button'; swapBtn.className = 'swap'; swapBtn.textContent = '⇅';
swapBtn.addEventListener('click', swapSize);
{
  const widthRow = document.querySelector('#g-canvas .row');
  widthRow.insertBefore(swapBtn, widthRow.querySelector('.rst'));
}

function labelFormats(){
  for(const { b, f } of fmtBtns){
    b.querySelector('span').textContent = t('fmt.' + f.id);
    b.title = f.id === 'poster' ? t('title.fmtPoster')
      : t('title.fmt').replace('{w}', f.w).replace('{h}', f.h).replace('{s}', f.scale);
  }
  swapBtn.title = t('title.swap');
}

/* ---------- export scale + output size ---------- */
const sScale = document.getElementById('sScale');
// the scale simple mode's print button uses: the current one when above 1,
// otherwise x3, or the largest that the browser can still draw (0: none)
function printScale(){
  if(P.exportScale > 1) return P.exportScale;
  let best = 0;
  for(const s of [2, 3]){
    const o = outputSize(P, s);
    if(fitsCanvas(o.w, o.h)) best = s;
  }
  return best;
}
for(const b of sScale.children){
  b.setAttribute('role', 'radio');
  b.addEventListener('click', () => {
    const v = b.dataset.v === '1' ? 1 : printScale();
    if(!v || P.exportScale === v) return;
    P.exportScale = v;
    onParamChange('exportScale');
  });
}
const scaleBox = document.getElementById('exportScale');
const outSize = document.getElementById('outSize');
const fitsCanvas = (w, h) => w <= MAX_SIDE && h <= MAX_SIDE && w * h <= MAX_AREA;
for(const b of scaleBox.children){
  b.addEventListener('click', () => {
    if(b.disabled) return;
    const v = +b.dataset.v;
    if(P.exportScale === v) return;
    P.exportScale = v;
    onParamChange('exportScale');
  });
}

// everything outside the generated controls that follows P
function syncCanvasExtras(){
  if(!EXPORT_SCALES.includes(P.exportScale)) P.exportScale = 1;
  const curOut = outputSize(P, P.exportScale);
  if(!fitsCanvas(curOut.w, curOut.h)){
    let best = 1;
    for(const s of EXPORT_SCALES){
      const o = outputSize(P, s);
      if(fitsCanvas(o.w, o.h)) best = s;
    }
    P.exportScale = best;
  }
  setSeg(scaleBox, P.exportScale);
  for(const b of scaleBox.children){
    const o = outputSize(P, +b.dataset.v);
    b.disabled = !fitsCanvas(o.w, o.h);
    b.title = b.disabled ? t('title.scaleTooBig') : `${o.w}×${o.h}`;
  }
  // simple mode: normal (x1) or print size. Print is x3, or the scale already
  // chosen when it is above 1 (the A poster chip picks x2 for A4)
  const printK = printScale();
  for(const b of sScale.children){
    const k = b.dataset.v === '1' ? 1 : printK;
    const o = outputSize(P, k);
    const on = b.dataset.v === '1' ? P.exportScale === 1 : P.exportScale > 1;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    b.disabled = !k;
    b.querySelector('b').textContent = t(b.dataset.v === '1' ? 's.scale.normal' : 's.scale.print') + (k ? ' ×' + k : '');
    b.querySelector('small').textContent = k ? `${o.w}×${o.h}` : '';
  }
  const o = outputSize(P, P.exportScale);
  outSize.title = t('export.out').replace('{w}', o.w).replace('{h}', o.h);
  outSize.innerHTML = '';
  const lab = document.createElement('small');
  lab.textContent = t('export.outLabel');
  outSize.append(lab, `${o.w}×${o.h}`);
  for(const { b, f } of fmtBtns) b.classList.toggle('on', f.w === P.width && f.h === P.height);
}

/* ---------- presets: visual picker ---------- */
function presetItems(){
  const out = PRESET_ORDER.map(id => ({
    value: id, name: t('presetShort.' + id), title: t('preset.' + id), user: false, params: PRESETS[id],
  }));
  for(const [n, params] of Object.entries(loadUserPresets())){
    out.push({ value: 'u:' + n, name: n, title: t('presets.user') + ' · ' + n, user: true, params });
  }
  return out;
}

// the looks in labelled sections; the older looks are folded away
function pickerGroups(){
  return {
    // a folded section's heading reads as the action: closed 'show (n)', open 'hide'
    sections: PICKER_GROUPS.map(g => ({ id: g.id, open: g.open, ids: g.ids,
      label: t('picker.' + g.id), labelOpen: g.open ? '' : t('picker.' + g.id + 'Open'),
      hint: t('picker.' + g.id + 'Hint') })),
    mine: t('picker.mine'),
    openKey: 'texlab-picker-open',
  };
}

const presetGrid = createPresetGrid(document.getElementById('presetGrid'), {
  items: presetItems,
  groups: pickerGroups,
  // looks that come with sample text show it: load its faces first (small
  // subsets only; MaruBuri's big file waits until the look is really used)
  prepare: Q => ensureFonts(Q, { skipBig: true }),
  size: () => ({ w: P.width, h: P.height }),
  labels: () => ({ del: t('title.delPresetNamed'), mod: t('presets.modified') }),
  onMark: updatePresetStatus,
  onPick: v => step(() => {
    const from = currentPreset;
    currentPreset = v;
    presetGrid.setValue(v);
    applyPreset(v, true, from);
  }),
  onDelete: deletePreset,
});
document.getElementById('savePreset').addEventListener('click', savePreset);
document.getElementById('presetGrid').closest('details').addEventListener('toggle', e => {
  if(e.target.open) presetGrid.fill();
});

// under the grid: the selected look's full name, and whether it was changed
function updatePresetStatus(v, modified){
  const el = document.getElementById('presetStatus');
  const name = !v ? t('presets.none') : v.startsWith('u:') ? v.slice(2) : t('preset.' + v);
  el.textContent = name;
  el.title = name;
  el.classList.toggle('mod', modified);
  el.dataset.mod = modified ? t('presets.modified') : '';
  const sm = document.getElementById('sLookMeta');
  sm.textContent = !v ? '' : v.startsWith('u:') ? v.slice(2) : t('presetShort.' + v);
  sm.title = name;
  sm.classList.toggle('mod', modified);
  sm.dataset.mod = modified ? t('presets.modified') : '';
}

// keepContent: switching looks keeps what the user made (canvas size, text and
// its settings, the screenshot layer, export scale); only the style changes.
// A look may come with sample content (a text template, its type setup and
// sample words): a content value the user has not changed (still the default,
// or still the previous look's sample) follows the new look; anything the user
// wrote or chose stays. Text stays on once the user has written their own words.
function sampleContent(from, to){
  const was = k => (k in from ? from[k] : DEFAULTS[k]);
  const next = k => (k in to ? to[k] : DEFAULTS[k]);
  const ownWords = SLOT_KEYS.some(k => P[k] !== was(k) && String(P[k]).trim());
  const keep = {};
  for(const k of CONTENT_KEYS){
    if(k === 'textOn') keep[k] = ownWords || P[k] !== was(k) ? P[k] : next(k);
    else keep[k] = P[k] === was(k) ? next(k) : P[k];
  }
  return keep;
}
function applyPreset(v, keepContent = false, from = ''){
  const to = resolvePreset(v);
  const keep = keepContent ? sampleContent(resolvePreset(from), to) : {};
  // a photo printed into the pattern stays when trying another look
  if(keepContent && P.srcMode === 'image' && hasUploadedImage()) keep.srcMode = 'image';
  P = { ...DEFAULTS, ...to, ...keep };
  syncUI(P);
  updateSections(P);
  onParamChange();
}

function savePreset(){
  const name = (prompt(t('prompt.presetName')) || '').trim();
  if(!name) return;
  const u = loadUserPresets();
  const d = {};
  // a preset is a look: canvas size, text, screenshot and export scale stay out
  for(const k of Object.keys(DEFAULTS)) if(!CONTENT_KEYS.includes(k) && P[k] !== DEFAULTS[k]) d[k] = P[k];
  u[name] = d;
  saveUserPresets(u);
  step(() => {
    currentPreset = 'u:' + name;
    presetGrid.build();
    presetGrid.setValue(currentPreset);
    onParamChange();
  });
  toast(t('toast.presetSaved'));
}

function deletePreset(v){
  if(!v.startsWith('u:')) return;
  const name = v.slice(2);
  if(!confirm(t('confirm.presetDelete').replace('{name}', name))) return;
  const u = loadUserPresets();
  delete u[name];
  saveUserPresets(u);
  presetGrid.build();
  if(currentPreset === v){
    // the look stays on screen; only the reset baseline moves to the defaults
    step(() => {
      currentPreset = '';
      presetGrid.setValue('');
      onParamChange();
    });
  }
  toast(t('toast.presetDeleted'));
}

/* ---------- look toolbar ---------- */
// RESET goes back to the selected preset. Loaded images stay loaded (just
// hidden by the reset switches), so an undo brings everything back
document.getElementById('reset').addEventListener('click', () => {
  step(() => applyPreset(currentPreset));
  toast(t('toast.reset'));
});

document.getElementById('rndSeed').addEventListener('click', () => step(() => {
  P.seed = 1 + Math.floor(Math.random() * 99999);
  syncUI(P); onParamChange();
}));

/* ---------- variations sheet ---------- */
const varBtn = document.getElementById('varBtn');
const variations = createVariations({
  getP: () => P,
  activeSection: () => lastSection,
  onOpenChange: open => {
    varBtn.classList.toggle('on', open);
    document.getElementById('sVar').classList.toggle('on', open);
    stage.classList.toggle('varying', open);
    if(open) setActual(false);
  },
  onAdopt: V => step(() => {
    const keep = {};
    for(const k of CONTENT_KEYS) keep[k] = P[k];
    P = { ...V, ...keep };
    syncUI(P);
    onParamChange();
  }),
});
varBtn.addEventListener('click', () => variations.isOpen() ? variations.close() : variations.open());

const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

const toBlob = cv => new Promise((res, rej) =>
  cv.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), 'image/png'));

// the finished PNG blob at the export scale. ×1 snapshots the preview canvas
// synchronously so live edits during toBlob cannot corrupt the output.
async function renderFinalBlob(snap, k){
  exporting = true;
  let cv = null;
  // never export with a stand-in font: wait for the text's faces
  let fresh = false;
  try{ fresh = await ensureFonts(snap); }catch{}
  if(fresh){ bumpFontGen(); requestRender(); }
  const isFast = !fresh && k === 1 && !pending && view.width === snap.width && view.height === snap.height;
  if(!isFast){
    const o = outputSize(snap, k);
    busy.textContent = t('busy.export').replace('{w}', o.w).replace('{h}', o.h);
    busy.classList.add('on');
  }
  try{
    if(isFast){
      cv = document.createElement('canvas');
      cv.width = view.width; cv.height = view.height;
      cv.getContext('2d').drawImage(view, 0, 0);
    } else {
      const t0 = performance.now();
      await nextFrame();
      cv = await renderExport(snap, k, nextFrame);
      statTime.textContent = `${Math.round(performance.now() - t0)} ms ×${k}`;
    }
    return await toBlob(cv);
  }finally{
    if(cv && cv !== view){ cv.width = cv.height = 0; }
    exporting = false;
    busy.textContent = t('busy');
    if(!pending) busy.classList.remove('on');
  }
}

document.getElementById('export').addEventListener('click', async () => {
  if(exporting) return;
  const snap = { ...P };
  const k = snap.exportScale || 1;
  try{
    const b = await renderFinalBlob(snap, k);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = k === 1 ? `texture-${snap.seed}.png` : `texture-${snap.seed}@${k}x.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }catch(err){
    console.error(err);
    toast(t('toast.exportFail'));
  }
});

document.getElementById('copyImg').addEventListener('click', async () => {
  if(exporting) return;
  if(!navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem === 'undefined'){
    toast(t('toast.copyUnsupported'));
    return;
  }
  const snap = { ...P };
  const k = snap.exportScale || 1;
  // the item takes a promise so the write starts inside the click (Safari needs that)
  const blob = renderFinalBlob(snap, k);
  try{
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    toast(t('toast.copied'));
  }catch(err){
    console.warn(err);
    blob.catch(() => {});
    toast(t('toast.copyFail'));
  }
});

document.getElementById('share').addEventListener('click', async () => {
  const url = shareURL(P, currentPreset);
  const hasImage = (P.shotOn && hasShotImage()) || (P.srcMode === 'image' && hasUploadedImage());
  try{
    await navigator.clipboard.writeText(url);
    toast(t(hasImage ? 'toast.linkNoImage' : 'toast.link'));
  }catch{
    toast(t('toast.linkFail'));
  }
});

document.getElementById('saveJson').addEventListener('click', () => exportPresetJSON(P));
document.getElementById('loadJson').addEventListener('click', () =>
  document.getElementById('jsonFile').click());
document.getElementById('jsonFile').addEventListener('change', async e => {
  const f = e.target.files[0];
  if(!f) return;
  try{
    const Q = await importPresetJSON(f);
    step(() => { P = Q; syncUI(P); updateSections(P); onParamChange(); });
    toast(t('toast.preset'));
  }catch{ toast(t('toast.jsonFail')); }
  e.target.value = '';
});

const uploadInput = document.getElementById('upload');
const clearUploadBtn = document.getElementById('clearUpload');
let uploadURL = null;
let uploadGen = 0;
uploadInput.addEventListener('change', e => { loadUpload(e.target.files[0], true); });
// an image printed into the pattern (source mode "image")
function loadUpload(f, fromInput = false){
  if(!f || !f.type.startsWith('image/')) return;
  if(!fromInput) uploadInput.value = '';
  const gen = ++uploadGen;
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.onload = () => {
    if(gen !== uploadGen){ URL.revokeObjectURL(url); return; }
    if(uploadURL) URL.revokeObjectURL(uploadURL);
    uploadURL = url;
    setUploadedImage(img);
    step(() => {
      P.srcMode = 'image';
      clearUploadBtn.hidden = false;
      syncUI(P); updateVisibility(P); onParamChange();
    });
    toast(t('toast.uploadLoaded'));
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    if(gen === uploadGen) toast(t('toast.shotFail'));
  };
  img.src = url;
}
clearUploadBtn.addEventListener('click', () => {
  uploadGen++;
  clearUploadedImage();
  if(uploadURL){ URL.revokeObjectURL(uploadURL); uploadURL = null; }
  uploadInput.value = '';
  clearUploadBtn.hidden = true;
  if(P.srcMode === 'image') P.srcMode = 'blobs';
  syncUI(P); updateVisibility(P); onParamChange();
  toast(t('toast.uploadCleared'));
});

/* ---------- screenshot layer: file input, drop on the stage, paste ---------- */
const shotInput = document.getElementById('shotFile');
const clearShotBtn = document.getElementById('clearShot');
let shotURL = null;
let shotGen = 0;

function loadShot(file, fromInput = false){
  if(!file || !file.type.startsWith('image/')) return false;
  // a pasted / dropped image replaces whatever the file field last showed
  if(!fromInput) shotInput.value = '';
  const gen = ++shotGen;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    if(gen !== shotGen){ URL.revokeObjectURL(url); return; }
    if(shotURL) URL.revokeObjectURL(shotURL);
    shotURL = url;
    setShotImage(img);
    step(() => {
      P.shotOn = true;
      clearShotBtn.hidden = false;
      syncUI(P, ['shotOn']);
      document.getElementById('g-shot').closest('details').open = true;
      onParamChange();
    });
    toast(t('toast.shotLoaded'));
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    if(gen === shotGen) toast(t('toast.shotFail'));
  };
  img.src = url;
  return true;
}
function dropShot(){
  shotGen++;
  clearShotImage();
  if(shotURL){ URL.revokeObjectURL(shotURL); shotURL = null; }
  shotInput.value = '';
  clearShotBtn.hidden = true;
}
shotInput.addEventListener('change', e => { loadShot(e.target.files[0], true); });
clearShotBtn.addEventListener('click', () => {
  dropShot();
  P.shotOn = false;
  syncUI(P, ['shotOn']);
  onParamChange();
  toast(t('toast.shotCleared'));
});

const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
stage.addEventListener('dragover', e => {
  if(!hasFiles(e)) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
  stage.classList.add('dropping');
});
stage.addEventListener('dragleave', e => {
  if(!stage.contains(e.relatedTarget)) stage.classList.remove('dropping');
});
stage.addEventListener('drop', e => {
  stage.classList.remove('dropping');
  if(!hasFiles(e)) return;
  e.preventDefault();
  const f = [...e.dataTransfer.files].find(x => x.type.startsWith('image/'));
  if(f) loadShot(f);
});

// paste an image anywhere (text pastes into fields work as usual)
document.addEventListener('paste', e => {
  const item = [...(e.clipboardData?.items || [])].find(i => i.kind === 'file' && i.type.startsWith('image/'));
  if(!item) return;
  if(loadShot(item.getAsFile())) e.preventDefault();
});

/* ---------- simple mode ---------- */
// shuffle: a new seed and a gentle nudge of the look (colors stay)
function shuffle(){
  step(() => {
    P = mutate(P, 'gentle');
    syncUI(P);
    onParamChange();
  });
}
const simple = createSimple({
  getP: () => P,
  setP: Q => { P = Q; syncUI(P); },
  base: () => (currentPreset ? baselineOf() : null),
  change: key => onParamChange(key),
  step,
  act: {
    format: pickFormat,
    swap: swapSize,
    shuffle,
    variations: () => variations.isOpen() ? variations.close() : variations.open(),
    undo, redo,
    chooseUpload: () => uploadInput.click(),
    chooseShot: () => shotInput.click(),
    dropUpload: f => loadUpload(f),
    dropShot: f => loadShot(f),
    clearUpload: () => clearUploadBtn.click(),
    clearShot: () => clearShotBtn.click(),
    hasUpload: hasUploadedImage,
    hasShot: hasShotImage,
  },
});

/* ---------- mode: simple / studio ----------
   Two views of the same P. UI only: localStorage, never the URL, so a link
   opens in whatever mode the visitor uses. New visitors start in simple */
const MODES = ['simple', 'studio'];
const modeBtns = [...document.querySelectorAll('#modeSwitch button')];
const gridEl = document.getElementById('presetGrid');
function applyMode(m){
  if(!MODES.includes(m)) m = 'simple';
  const changed = document.body.dataset.mode !== m;
  document.body.dataset.mode = m;
  modeBtns.forEach(b => {
    b.classList.toggle('on', b.dataset.v === m);
    b.setAttribute('aria-checked', b.dataset.v === m ? 'true' : 'false');
  });
  try{ localStorage.setItem('texlab-mode', m); }catch{}
  // one preset grid, moved to the view in use (its thumbnails stay drawn)
  const slot = document.getElementById(m === 'simple' ? 'sGridSlot' : 'gridSlotStudio');
  if(gridEl.parentNode !== slot) slot.appendChild(gridEl);
  presetGrid.fill();
  // fields typed into one view show up in the other
  syncUI(P);
  updateVisibility(P);
  simple.sync(P);
  closeMore();
  if(changed) panel.scrollTop = 0;
}
modeBtns.forEach(b => {
  b.setAttribute('role', 'radio');
  b.addEventListener('click', () => applyMode(b.dataset.v));
});

/* ---------- more menu (simple mode): link and JSON ---------- */
const moreBtn = document.getElementById('moreBtn');
const moreMenu = document.getElementById('moreMenu');
function closeMore(){
  if(moreMenu.hidden) return;
  moreMenu.hidden = true;
  moreBtn.setAttribute('aria-expanded', 'false');
  moreBtn.classList.remove('on');
}
moreBtn.addEventListener('click', () => {
  if(!moreMenu.hidden){ closeMore(); return; }
  moreMenu.hidden = false;
  moreBtn.setAttribute('aria-expanded', 'true');
  moreBtn.classList.add('on');
  moreMenu.querySelector('button').focus();
});
moreMenu.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if(!b) return;
  closeMore();
  document.getElementById(b.dataset.act).click();
});
document.addEventListener('pointerdown', e => {
  if(!moreMenu.hidden && !moreMenu.contains(e.target) && !moreBtn.contains(e.target)) closeMore();
});
moreMenu.addEventListener('keydown', e => {
  const items = [...moreMenu.querySelectorAll('button')];
  const i = items.indexOf(document.activeElement);
  if(e.key === 'Escape'){ e.preventDefault(); closeMore(); moreBtn.focus(); }
  else if(e.key === 'ArrowDown'){ e.preventDefault(); items[(i + 1) % items.length].focus(); }
  else if(e.key === 'ArrowUp'){ e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  else if(e.key === 'Tab') closeMore();
});

/* ---------- language ---------- */
const langBtns = [...document.querySelectorAll('#langSwitch button')];
function applyLang(l){
  setLang(l);
  langBtns.forEach(b => {
    b.classList.toggle('on', b.dataset.lang === getLang());
    b.setAttribute('aria-checked', b.dataset.lang === getLang() ? 'true' : 'false');
  });
  applyStatic();
  relabelControls();
  presetGrid.build();
  presetGrid.setValue(currentPreset);
  labelFormats();
  syncCanvasExtras();
  updateZoomInfo();
  updateTextFitNote();
  variations.relabel();
  simple.label();
  simple.sync(P);
  // drawGuides caches on the language too
  guidesKey = '';
  drawGuides();
}
langBtns.forEach(b => {
  b.setAttribute('role', 'radio');
  b.addEventListener('click', () => applyLang(b.dataset.lang));
});

/* ---------- theme: brutal (print shop) / calm (neutral studio) ----------
   UI-only, so it lives in localStorage, not in the URL. index.html applies the
   saved theme before first paint */
const THEMES = ['brutal', 'calm'];
const themeBtns = [...document.querySelectorAll('#themeSwitch button')];
function applyTheme(th){
  if(!THEMES.includes(th)) th = 'brutal';
  document.documentElement.dataset.theme = th;
  document.body.dataset.theme = th;
  themeBtns.forEach(b => {
    b.classList.toggle('on', b.dataset.v === th);
    b.setAttribute('aria-checked', b.dataset.v === th ? 'true' : 'false');
  });
  try{ localStorage.setItem('texlab-theme', th); }catch{}
}
themeBtns.forEach(b => {
  b.setAttribute('role', 'radio');
  b.addEventListener('click', () => applyTheme(b.dataset.v));
});
applyTheme(document.body.dataset.theme);

/* ---------- panel resize ---------- */
const panel = document.getElementById('panel');
const resizer = document.getElementById('resizer');
const panelMaxW = () => parseFloat(getComputedStyle(panel).maxWidth) || 640;
try{
  const w = +localStorage.getItem('texlab-panelw');
  if(w >= 300 && w <= panelMaxW()) panel.style.width = w + 'px';
}catch{}
resizer.addEventListener('pointerdown', e => {
  e.preventDefault();
  resizer.setPointerCapture(e.pointerId);
  resizer.classList.add('dragging');
  const startX = e.clientX, startW = panel.offsetWidth, maxW = panelMaxW();
  const onMove = ev => {
    const w = Math.max(300, Math.min(maxW, startW + (startX - ev.clientX)));
    panel.style.width = w + 'px';
  };
  const onUp = ev => {
    resizer.classList.remove('dragging');
    resizer.releasePointerCapture(ev.pointerId);
    resizer.removeEventListener('pointermove', onMove);
    resizer.removeEventListener('pointerup', onUp);
    try{ localStorage.setItem('texlab-panelw', panel.offsetWidth); }catch{}
  };
  resizer.addEventListener('pointermove', onMove);
  resizer.addEventListener('pointerup', onUp);
});

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg){
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('on'); el.hidden = true; }, 2600);
}

/* ---------- init: URL state > first preset ---------- */
const fromURL = readURL();
if(fromURL && (Object.keys(fromURL.params).length || fromURL.ps)){
  P = { ...DEFAULTS, ...fromURL.params };
  if(fromURL.ps && presetGrid.has(fromURL.ps)) currentPreset = fromURL.ps;
  restoring = true;
  presetGrid.build();
  presetGrid.setValue(currentPreset);
  syncUI(P); updateSections(P, true);
  onParamChange();
  restoring = false;
} else {
  currentPreset = Object.keys(PRESETS)[0];
  restoring = true;
  presetGrid.build();
  presetGrid.setValue(currentPreset);
  applyPreset(currentPreset);
  updateSections(P, true);
  restoring = false;
}
applyMode(document.body.dataset.mode);
applyLang(getLang());
history.reset(snapshot());
updateUndoButtons();
document.body.classList.add('ready');
