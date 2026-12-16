// visual preset picker: small renders of every preset (factory and the
// user's own) at the current canvas aspect ratio, in labelled sections (the
// user's own on top, then the factory sections; a section marked closed is
// folded behind a button and its open state is remembered). Thumbnails show
// the look only (no screenshot, and no text unless the look comes with sample
// text: the template looks show their lockup), are cached per preset +
// aspect, and are drawn lazily one per frame so the panel stays responsive;
// a folded section's thumbnails wait until it opens.
// Keyboard: each section's tiles are a radio group; one Tab stop (the
// selected tile, or the first visible one), the arrow keys move and pick
// across all visible tiles, as the old <select> did.

import { DEFAULTS } from '../state/params.js';
import { renderThumb, thumbDpr, yieldFrame } from './thumbs.js';

// items(): [{ value, name, title, user, params }]
// labels(): { del, mod }   onMark(value, modified): after the selection marks change
// prepare(P): optional promise awaited before a tile is drawn (webfonts)
// groups(): { sections: [{ id, label, labelOpen, hint, open, ids }], mine: label,
//   openKey: localStorage key }. A folded section (open false) shows label
//   (with {n}, the number of looks inside) while closed, labelOpen and its
//   hint while open. Looks missing from every section join the last one.
export function createPresetGrid(box, { items, size, onPick, onDelete, labels, onMark, prepare, groups }){
  let value = '';
  let modified = false;
  let gen = 0;
  const cache = new Map();   // key (with px size + dpr) -> canvas
  let tiles = [];            // { value, el, main, thumb, baseKey, drawnKey, params, sec }
  let secs = [];             // { id, el, head, body, count, ttl, hint, label, labelOpen, foldable, open }
  let watchedThumb = null;
  let refreshTimer = null;

  const aspectKey = () => { const s = size(); return s.w + 'x' + s.h; };
  const baseKeyOf = it => it.value + '|' + aspectKey() + '|' + JSON.stringify(it.params);

  // exact displayed CSS size of the canvas content box inside .pt-thumb
  function thumbBox(el){
    const r = el.getBoundingClientRect();
    if(r.width < 1 || r.height < 1) return null;
    const cs = getComputedStyle(el);
    const w = r.width - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0);
    const h = r.height - (parseFloat(cs.borderTopWidth) || 0) - (parseFloat(cs.borderBottomWidth) || 0);
    if(w < 1 || h < 1) return null;
    return { w, h };
  }

  function tileMetrics(el){
    const b = thumbBox(el);
    if(!b) return null;
    const dpr = thumbDpr();
    const pxW = Math.max(1, Math.round(b.w * dpr));
    const pxH = Math.max(1, Math.round(b.h * dpr));
    return { w: b.w, h: b.h, dpr, pxW, pxH, sizeKey: `${pxW}x${pxH}@${dpr}` };
  }

  function putCache(key, cv){
    if(cache.has(key)) cache.delete(key);
    cache.set(key, cv);
    while(cache.size > 160) cache.delete(cache.keys().next().value);
  }

  // rows of six, or rows of four for the widest canvases (16:9, 1.91:1),
  // whose thumbnails would get too flat
  function cols(){
    const s = size();
    return s.w / s.h > 1.6 ? 4 : 6;
  }

  function makeTile(it, L){
    const el = document.createElement('div');
    el.className = 'ptile' + (it.user ? ' user' : '');
    const main = document.createElement('button');
    main.type = 'button'; main.className = 'pt-main';
    main.setAttribute('role', 'radio');
    main.title = it.title;
    const thumb = document.createElement('span');
    thumb.className = 'pt-thumb';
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
    const t = { value: it.value, el, main, thumb, baseKey: baseKeyOf(it), drawnKey: '', params: it.params, sec: null };
    tiles.push(t);
    return t;
  }

  // folded sections the user opened or closed: { id: true|false }
  function openState(G){
    try{ return JSON.parse(localStorage.getItem(G.openKey) || '{}') || {}; }catch{ return {}; }
  }
  function saveOpen(G){
    const o = {};
    for(const sc of secs) if(sc.foldable) o[sc.id] = sc.open;
    try{ localStorage.setItem(G.openKey, JSON.stringify(o)); }catch{}
  }

  function watchSampleThumb(){
    if(!ro) return;
    const first = tiles.find(shown)?.thumb || null;
    if(first === watchedThumb) return;
    if(watchedThumb) ro.unobserve(watchedThumb);
    watchedThumb = first;
    if(watchedThumb) ro.observe(watchedThumb, { box: 'content-box' });
  }

  function build(){
    gen++;
    clearTimeout(refreshTimer);
    const s = size();
    box.style.setProperty('--cols', cols());
    box.style.setProperty('--thumb-ar', `${(s.h / s.w) * 100}%`);
    if(watchedThumb && ro){ ro.unobserve(watchedThumb); watchedThumb = null; }
    box.innerHTML = '';
    tiles = []; secs = [];
    const L = labels();
    const G = groups();
    const all = items();
    const known = new Set(G.sections.flatMap(sc => sc.ids));
    const mine = all.filter(it => it.user);
    const plan = [];
    if(mine.length) plan.push({ id: 'mine', label: G.mine, hint: '', foldable: false, open: true, items: mine });
    const stored = openState(G);
    G.sections.forEach((sc, i) => {
      const its = sc.ids.map(id => all.find(it => it.value === id && !it.user)).filter(Boolean);
      if(i === G.sections.length - 1) its.push(...all.filter(it => !it.user && !known.has(it.value)));
      const foldable = !sc.open;
      plan.push({ id: sc.id, label: sc.label, labelOpen: sc.labelOpen, hint: sc.hint, foldable,
        open: foldable ? stored[sc.id] === true : true, items: its });
    });
    for(const p of plan){
      if(!p.items.length) continue;
      const el = document.createElement('section');
      el.className = 'pgroup' + (p.foldable ? ' fold' : '');
      el.dataset.g = p.id;
      const head = document.createElement(p.foldable ? 'button' : 'div');
      head.className = 'pg-head';
      if(p.foldable) head.type = 'button';
      const ttl = document.createElement('span');
      ttl.className = 'pg-title'; ttl.textContent = p.label;
      const count = document.createElement('span');
      count.className = 'pg-count';
      head.append(ttl, count);
      let hint = null;
      if(p.hint){
        hint = document.createElement('span');
        hint.className = 'pg-hint'; hint.textContent = p.hint;
        head.appendChild(hint);
      }
      const body = document.createElement('div');
      body.className = 'pg-tiles';
      body.setAttribute('role', 'radiogroup');
      body.setAttribute('aria-label', p.label.replace(/\s*[(（]\{n\}[)）]/, ''));
      const sc = { id: p.id, el, head, body, count, ttl, hint,
        label: p.label, labelOpen: p.labelOpen, foldable: p.foldable, open: p.open };
      for(const it of p.items){ const t = makeTile(it, L); t.sec = sc; body.appendChild(t.el); }
      if(p.foldable){
        body.id = 'pg-' + p.id;
        head.setAttribute('aria-controls', body.id);
        head.addEventListener('click', () => {
          sc.open = !sc.open; saveOpen(G); showSections(); mark(); watchSampleThumb(); drawMissing(++gen);
        });
      }
      el.append(head, body);
      box.appendChild(el);
      secs.push(sc);
    }
    showSections();
    mark();
    watchSampleThumb();
    drawMissing(gen);
  }

  // fold closed sections; headings show the count, or the action when foldable
  function showSections(){
    for(const sc of secs){
      const n = tiles.filter(t => t.sec === sc).length;
      sc.body.hidden = !sc.open;
      sc.el.classList.toggle('open', sc.open);
      if(sc.foldable){
        sc.head.setAttribute('aria-expanded', sc.open ? 'true' : 'false');
        sc.ttl.textContent = sc.open ? sc.labelOpen : sc.label.replace('{n}', n);
        if(sc.hint) sc.hint.hidden = !sc.open;
        sc.count.hidden = true;
      } else sc.count.textContent = String(n);
    }
  }

  const shown = t => !t.sec.body.hidden;

  function needsDraw(){
    for(const t of tiles){
      if(!shown(t)) continue;
      const m = tileMetrics(t.thumb);
      if(!m) continue;
      if(t.drawnKey !== t.baseKey + '|' + m.sizeKey || !t.thumb.firstChild) return true;
    }
    return false;
  }

  async function drawMissing(g){
    // wait for layout to settle before measuring displayed tile boxes
    await yieldFrame();
    if(g !== gen) return;
    let rendered = 0;
    for(const t of tiles){
      if(g !== gen) return;
      if(!shown(t)) continue;
      let m = tileMetrics(t.thumb);
      if(!m) continue;
      let fullKey = t.baseKey + '|' + m.sizeKey;
      if(t.drawnKey === fullKey && t.thumb.firstChild) continue;
      const cached = cache.get(fullKey);
      if(cached){
        putCache(fullKey, cached);
        t.thumb.replaceChildren(cached);
        t.drawnKey = fullKey;
        continue;
      }
      if(rendered > 0){
        await yieldFrame();
        if(g !== gen) return;
        m = tileMetrics(t.thumb);
        if(!m) continue;
        fullKey = t.baseKey + '|' + m.sizeKey;
        if(t.drawnKey === fullKey && t.thumb.firstChild) continue;
        const hit2 = cache.get(fullKey);
        if(hit2){
          putCache(fullKey, hit2);
          t.thumb.replaceChildren(hit2);
          t.drawnKey = fullKey;
          continue;
        }
      }
      const s = size();
      const P = { ...DEFAULTS, ...t.params, width: s.w, height: s.h };
      if(prepare && P.textOn){
        try{ await prepare(P); }catch{}
        if(g !== gen) continue;
        m = tileMetrics(t.thumb);
        if(!m) continue;
        fullKey = t.baseKey + '|' + m.sizeKey;
        if(t.drawnKey === fullKey && t.thumb.firstChild) continue;
      }
      try{
        const cv = renderThumb(P, m.w, document.createElement('canvas'), {
          cssH: m.h, dpr: m.dpr, pxW: m.pxW, pxH: m.pxH,
        });
        putCache(fullKey, cv);
        if(g === gen){
          t.thumb.replaceChildren(cv);
          t.drawnKey = fullKey;
        }
        rendered++;
      }catch(err){ console.warn(err); }
    }
  }

  function scheduleRefresh(){
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      watchSampleThumb();
      if(needsDraw()) drawMissing(++gen);
    }, 150);
  }

  // redraw when tile content box resizes (panel drag, viewport resize, theme border change)
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleRefresh) : null;
  if(ro) ro.observe(box);

  // redraw when devicePixelRatio changes (moving between monitors, browser zoom)
  let dprMQ = null;
  function watchDpr(){
    if(dprMQ) dprMQ.removeEventListener('change', onDpr);
    if(typeof window === 'undefined' || !window.matchMedia) return;
    dprMQ = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    dprMQ.addEventListener('change', onDpr, { once: true });
  }
  function onDpr(){
    watchDpr();
    scheduleRefresh();
  }
  watchDpr();

  function mark(){
    for(const t of tiles){
      const on = t.value === value;
      t.el.classList.toggle('on', on);
      t.el.classList.toggle('mod', on && modified);
      t.main.setAttribute('aria-checked', on ? 'true' : 'false');
      t.main.tabIndex = on ? 0 : -1;
      if(on) t.main.setAttribute('aria-description', modified ? labels().mod : '');
    }
    // nothing selected (e.g. a deleted preset), or the selected tile is
    // folded or filtered away: the first visible tile takes Tab
    const sel = tiles.find(t => t.value === value);
    if(tiles.length && (!sel || !shown(sel))){
      const first = tiles.find(shown);
      if(first) first.main.tabIndex = 0;
    }
    for(const sc of secs) sc.el.classList.toggle('has-on', !!sel && sel.sec === sc && !shown(sel));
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
    const vis = tiles.filter(shown);
    const i = vis.findIndex(t => t.main === e.currentTarget);
    if(i < 0) return;
    const c = cols();
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: c, ArrowUp: -c }[e.key];
    let j;
    if(step != null) j = Math.max(0, Math.min(vis.length - 1, i + step));
    else if(e.key === 'Home') j = 0;
    else if(e.key === 'End') j = vis.length - 1;
    else return;
    e.preventDefault();
    if(j !== i) pick(vis[j].value, true);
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
    // draw thumbnails that were skipped while the grid was folded away, or need a new size
    fill(){ watchSampleThumb(); drawMissing(++gen); },
    setValue(v){ value = v; mark(); },
    getValue(){ return value; },
    setModified(m){ if(m !== modified){ modified = m; mark(); } },
    has(v){ return items().some(it => it.value === v); },
  };
}
