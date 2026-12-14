// visual preset picker: a grid of small renders of every preset (factory and
// the user's own) at the current canvas aspect ratio. Thumbnails show the look
// only (no screenshot, and no text unless the look comes with sample text: the
// template looks show their lockup), are cached per preset + aspect, and are
// drawn lazily one per frame so the panel stays responsive.
// Keyboard: the grid is a radio group — Tab lands on the selected tile, the
// arrow keys move and pick, as the old <select> did.

import { DEFAULTS } from '../state/params.js';
import { renderThumb, yieldFrame } from './thumbs.js';

// items(): [{ value, name, title, user, params }]
// labels(): { del, mod }   onMark(value, modified): after the selection marks change
// prepare(P): optional promise awaited before a tile is drawn (webfonts)
export function createPresetGrid(box, { items, size, onPick, onDelete, labels, onMark, prepare }){
  let value = '';
  let modified = false;
  let gen = 0;
  const cache = new Map();   // key -> canvas
  let tiles = [];            // { value, el, main, thumb, key, params }

  const aspectKey = () => { const s = size(); return s.w + 'x' + s.h; };
  const keyOf = it => it.value + '|' + aspectKey() + '|' + JSON.stringify(it.params);

  // 12 looks: two rows of six, or three rows of four for the widest canvases
  // (16:9, 1.91:1), whose thumbnails would get too flat
  function cols(){
    const s = size();
    return s.w / s.h > 1.6 ? 4 : 6;
  }

  function build(){
    gen++;
    const s = size();
    box.style.setProperty('--cols', cols());
    box.innerHTML = '';
    tiles = [];
    const L = labels();
    for(const it of items()){
      const el = document.createElement('div');
      el.className = 'ptile' + (it.user ? ' user' : '');
      const main = document.createElement('button');
      main.type = 'button'; main.className = 'pt-main';
      main.setAttribute('role', 'radio');
      main.title = it.title;
      const thumb = document.createElement('span');
      thumb.className = 'pt-thumb';
      thumb.style.aspectRatio = `${s.w} / ${s.h}`;
      const name = document.createElement('span');
      name.className = 'pt-name'; name.textContent = it.name;
      main.append(thumb, name);
      main.addEventListener('click', () => pick(it.value));
      main.addEventListener('keydown', onKey);
      el.appendChild(main);
      if(it.user){
        const del = document.createElement('button');
        del.type = 'button'; del.className = 'pt-del';
        del.textContent = '✕'; del.title = L.del.replace('{name}', it.name);
        del.setAttribute('aria-label', del.title);
        del.addEventListener('click', () => onDelete(it.value));
        el.appendChild(del);
      }
      box.appendChild(el);
      const key = keyOf(it);
      const t = { value: it.value, el, main, thumb, key, params: it.params };
      const hit = cache.get(key);
      if(hit) thumb.appendChild(hit);
      tiles.push(t);
    }
    mark();
    drawMissing(gen);
  }

  async function drawMissing(g){
    for(const t of tiles){
      if(t.thumb.firstChild) continue;
      await yieldFrame();
      if(g !== gen) return;
      if(t.thumb.firstChild) continue;
      const w = t.thumb.clientWidth;
      if(!w) continue;     // hidden (folded section): drawn on the next build
      const s = size();
      const P = { ...DEFAULTS, ...t.params, width: s.w, height: s.h };
      if(prepare && P.textOn){
        try{ await prepare(P); }catch{}
        if(g !== gen || t.thumb.firstChild) continue;
      }
      try{
        const cv = renderThumb(P, w, document.createElement('canvas'));
        if(cache.size > 120) cache.clear();
        cache.set(t.key, cv);
        if(g === gen && !t.thumb.firstChild) t.thumb.appendChild(cv);
      }catch(err){ console.warn(err); }
    }
  }

  function mark(){
    for(const t of tiles){
      const on = t.value === value;
      t.el.classList.toggle('on', on);
      t.el.classList.toggle('mod', on && modified);
      t.main.setAttribute('aria-checked', on ? 'true' : 'false');
      t.main.tabIndex = on ? 0 : -1;
      if(on) t.main.setAttribute('aria-description', modified ? labels().mod : '');
    }
    // nothing selected (e.g. a deleted preset): the first tile takes Tab
    if(tiles.length && !tiles.some(t => t.value === value)) tiles[0].main.tabIndex = 0;
    if(onMark) onMark(value, modified);
  }

  function pick(v, focus = false){
    onPick(v);
    if(focus){
      const t = tiles.find(x => x.value === v);
      if(t) t.main.focus();
    }
  }

  function onKey(e){
    const i = tiles.findIndex(t => t.main === e.currentTarget);
    if(i < 0) return;
    const c = cols();
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: c, ArrowUp: -c }[e.key];
    let j;
    if(step != null) j = Math.max(0, Math.min(tiles.length - 1, i + step));
    else if(e.key === 'Home') j = 0;
    else if(e.key === 'End') j = tiles.length - 1;
    else return;
    e.preventDefault();
    if(j !== i) pick(tiles[j].value, true);
  }

  let lastAspect = '';
  return {
    build(){ lastAspect = aspectKey(); build(); },
    // call after any change: rebuilds only when the aspect ratio changed
    maybeRefresh(){
      if(aspectKey() === lastAspect) return;
      lastAspect = aspectKey();
      clearTimeout(this._t);
      this._t = setTimeout(build, 250);
    },
    // draw thumbnails that were skipped while the grid was folded away
    fill(){ drawMissing(gen); },
    setValue(v){ value = v; mark(); },
    getValue(){ return value; },
    setModified(m){ if(m !== modified){ modified = m; mark(); } },
    has(v){ return items().some(it => it.value === v); },
  };
}
