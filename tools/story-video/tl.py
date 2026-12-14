# 2026-12 영상용 공용 도구: 페이지 열기, 도우미 JS, 엔진으로 카드 그리기.
# rec2.py(녹화)와 탐색용 스크립트가 같이 쓴다.
import base64, json, os
from playwright.sync_api import sync_playwright

URL = os.environ.get('TEXLAB_URL', 'http://localhost:5173/')   # 앱 개발 서버 주소 (npm run dev 기본값)
# 세로: 폰 크기 405x720 CSS를 2.6667배 -> 1080x1920 (모바일 배치)
# 가로: 1280x720 CSS를 1.5배 -> 1920x1080 (데스크톱 배치, 패널+스테이지)
LAYOUTS = {
    'v': dict(viewport={'width': 405, 'height': 720}, device_scale_factor=1080 / 405, is_mobile=True, has_touch=True),
    'h': dict(viewport={'width': 1280, 'height': 720}, device_scale_factor=1.5, is_mobile=False, has_touch=False),
}

# 페이지가 뜨기 전에: 언어 한국어, 테마 브루탈, 변주 설정 초기화, Math.random을 정해진 순서로
INIT = """
try{ localStorage.setItem('texlab-lang','ko'); localStorage.setItem('texlab-theme','brutal');
     localStorage.removeItem('texlab-variations'); localStorage.setItem('texlab-panelw', '%(panelw)s'); }catch(e){}
(()=>{ let s = 12345;
  const mb = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  Math.random = mb; window.__seedRandom = n => { s = n; };
})();
"""

HELPERS = """
() => {
  window.__row = k => document.querySelector(`.row[data-k="${k}"]`);
  window.__inp = k => __row(k).querySelector('input,textarea,select');
  window.__set = (k, v) => { const sg = [...__row(k).querySelectorAll('.seg button')].find(b => b.dataset.v === String(v)); if(sg){ if(!sg.classList.contains('on')) sg.click(); return; }
    const i = __inp(k); if(i.type === 'checkbox') i.checked = v; else i.value = v;
    i.dispatchEvent(new Event('input', {bubbles:true})); i.dispatchEvent(new Event('change', {bubbles:true})); };
  window.__thumb = k => { const i = __inp(k), r = i.getBoundingClientRect(); const f = (i.value - i.min) / (i.max - i.min);
    return [r.left + 8 + f * (r.width - 16), r.top + r.height / 2]; };
  window.__el = s => typeof s === 'string' ? document.querySelector(s) : s;
  window.__center = s => { const r = __el(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  window.__head = gid => document.getElementById(gid).closest('details').querySelector('summary .hsw input');
  window.__fmt = id => [...document.querySelectorAll('#formats .fmt')].find(b => b.querySelector('b').textContent === id);
  window.__tile = name => [...document.querySelectorAll('#presetGrid .pt-main')].find(b => b.querySelector('.pt-name').textContent === name);
  // vite가 고친 파일에 ?t=… 를 붙여 부르므로, 앱이 실제로 쓰는 그 모듈 인스턴스를 가져온다
  window.__mod = p => { const hit = performance.getEntriesByType('resource').map(e => e.name).find(n => new URL(n).pathname === p);
    return import(hit || p); };
  window.__busy = () => document.getElementById('busy').classList.contains('on');
  const ring = document.createElement('div');
  ring.id = '__ring';
  ring.style.cssText = 'position:fixed;z-index:99999;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(255,255,255,.55);border:2px solid rgba(0,0,0,.55);pointer-events:none;opacity:0;left:0;top:0';
  document.body.appendChild(ring);
  window.__ring = (x, y, o, s = 1) => { ring.style.left = x + 'px'; ring.style.top = y + 'px'; ring.style.opacity = o; ring.style.transform = `scale(${s})`; };
}
"""


def open_page(pw, kind, panelw=440, url=None):
    b = pw.chromium.launch(args=['--lang=ko-KR'])   # 파일 칸의 브라우저 글자(파일 선택)도 한국어로
    ctx = b.new_context(locale='ko-KR', accept_downloads=True, **LAYOUTS[kind])
    ctx.add_init_script(INIT % {'panelw': panelw})
    pg = ctx.new_page()
    pg.goto(url or URL)
    pg.wait_for_function("document.fonts.status === 'loaded'")
    pg.wait_for_timeout(1500)
    pg.evaluate(HELPERS)
    return b, pg


def settle(pg):
    pg.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)))")
    # 'RENDERING…' 표시는 꺼질 때 0.15초 동안 흐려지며 사라진다. 완전히 사라진 뒤에 찍는다.
    pg.wait_for_function("(()=>{const b=document.getElementById('busy');return !b.classList.contains('on') && getComputedStyle(b).opacity==='0'})()", timeout=120000)


def card(pg, preset, over, w, h, shot=None):
    """엔진으로 w x h 그림 한 장을 그려 PNG 바이트로 돌려준다 (화면 녹화와 별개 페이지에서).
    shot: 스크린샷 층에 얹을 PNG 파일 경로 (over 에 shotOn:true 와 같이)."""
    shot_url = 'data:image/png;base64,' + base64.b64encode(open(shot, 'rb').read()).decode() if shot else None
    d = pg.evaluate("""async ([preset, ov, w, h, shotUrl]) => {
      const m = await __mod('/src/state/params.js');
      const pl = await __mod('/src/engine/pipeline.js');
      const tx = await __mod('/src/engine/text.js');
      const src = await __mod('/src/engine/source.js');
      const ovl = await __mod('/src/engine/overlay.js');
      if(shotUrl){ const img = new Image(); img.src = shotUrl; await img.decode(); ovl.setShotImage(img); }
      const P = { ...m.DEFAULTS, ...(preset ? m.PRESETS[preset] : {}), ...ov, width: w, height: h };
      if(P.textOn){ await document.fonts.load(tx.textFontSpec(P, 40), P.text); src.bumpFontGen(); }
      const cv = document.createElement('canvas');
      pl.renderAt(P, 1, cv);
      return cv.toDataURL('image/png');
    }""", [preset, over, w, h, shot_url])
    return base64.b64decode(d.split(',')[1])
