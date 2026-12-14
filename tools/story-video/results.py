# 2026-12-15 "결과물" 영상: 앱 화면 없이, 앱 엔진이 그린 완성 그림만으로 만든다.
#
# 사용법:
#   python3 results.py 대본.json 결과.mp4 [--url 주소] [--work 작업폴더] [--song 곡.wav]
#       대본대로 그림을 엔진으로 그리고(작업폴더에 PNG로 모아 둠, 대본 값이 같으면 다시 그리지 않음),
#       장면마다 종이·탁자 위에 얹어 프레임을 만들고, ffmpeg로 소리 없는 mp4를 만든다.
#       --song 을 주면 곡을 0:00부터 입힌 확인용 파일(결과-preview-audio.mp4)도 만든다.
#   python3 results.py 대본.json --art 이름[,이름...] [--url 주소] [--work 작업폴더]
#       그림만 그린다(값 고르기용). 작업폴더/art/이름.png
#   python3 results.py 대본.json --frame 초[,초...] [--work 작업폴더]
#       그 시각의 프레임만 PNG로 뽑는다(작업폴더/frame-초.png)
#   python3 results.py 대본.json --stills 폴더 [--work 작업폴더]
#       대본의 "stills" 목록에 적힌 그림을 JPEG로 저장한다(앱 소개용 그림)
#   python3 results.py 대본.json --check 영상.mp4
#       완성 파일에서 화면이 바뀌는 프레임을 찾아 대본의 컷 시각과 맞는지 본다(mp4를 만들 때도 자동으로 함)
#
# 앱 개발 서버 주소: --url 또는 환경 변수 TEXLAB_URL (기본 http://localhost:5173/).
# 필요한 것: playwright(+chromium), Pillow, numpy, ffmpeg. 경로는 모두 대본 파일이나 이 파일 기준 상대 경로.
import sys, os, json, hashlib, base64, subprocess, math, argparse
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30

# ---------------------------------------------------------------- 엔진으로 그리기

# 엔진 모듈은 앱이 실제로 쓰는 인스턴스로 가져온다(vite가 고친 파일에 ?t=… 를 붙여 부르므로).
JS_MOD = """() => {
  window.__mod = p => { const hit = performance.getEntriesByType('resource').map(e => e.name).find(n => new URL(n).pathname === p);
    return import(hit || p); };
}"""

# 그림 한 장: 프리셋 -> 팔레트 -> 리소 잉크 세트 -> 덮어쓸 값 순서로 값을 만들고,
# 앱의 글꼴 불러오기(ensureFonts)로 글자에 필요한 글꼴을 받은 뒤 renderAt(P, k)로 그린다.
# 그리고 글자마다 어느 글꼴로 그려졌는지 재서, 지정한 글꼴 어디에도 없는 글자(대체 글꼴)를 돌려준다.
JS_RENDER = """
async (spec) => {
  const m = await __mod('/src/state/params.js');
  const pal = await __mod('/src/state/palettes.js');
  const pl = await __mod('/src/engine/pipeline.js');
  const fl = await __mod('/src/engine/fontload.js');
  const src = await __mod('/src/engine/source.js');
  const lk = await __mod('/src/engine/lockup.js');
  const tx = await __mod('/src/engine/text.js');
  let P = { ...m.DEFAULTS, ...(spec.preset ? m.PRESETS[spec.preset] : {}) };
  if(spec.preset && !m.PRESETS[spec.preset]) throw new Error('no preset ' + spec.preset);
  if(spec.palette && !pal.PALETTES.find(p => p.id === spec.palette)) throw new Error('no palette ' + spec.palette);
  const ov = spec.over || {};
  // 팔레트는 소스 모드와 인쇄 방식에 따라 색을 나눠 주므로 그 셋을 먼저 정한다
  for(const k of ['srcMode', 'htOn', 'printMode']) if(k in ov) P[k] = ov[k];
  if(spec.palette) P = pal.applyPalette(P, spec.palette);
  if(spec.riso) pal.applyRisoSet(P, spec.riso);
  Object.assign(P, ov, { width: spec.w, height: spec.h });
  await document.fonts.ready;
  await fl.ensureFonts(P);
  await fl.ensureFonts(P);
  src.bumpFontGen();
  // 대체 글꼴 검사: 글자 하나를 끝에 서로 다른 대체 글꼴을 붙여 두 번 그려 픽셀이 다르면
  // 지정한 글꼴 어디에도 없는 글자(대체 글꼴로 그려짐). 폭만 재면 한글은 둘 다 1em이라 못 잡는다
  const bad = [], used = {};
  if(P.textOn){
    const runs = lk.isLockup(P) ? lk.lockupRuns(P) : [{ font: tx.textFontSpec(P, 40), text: P.text }];
    const cv0 = document.createElement('canvas'); cv0.width = 80; cv0.height = 64;
    const c = cv0.getContext('2d', { willReadFrequently: true });
    const shot = (f, ch) => { c.clearRect(0, 0, 80, 64); c.font = f; c.fillStyle = '#000'; c.fillText(ch, 10, 48);
      return c.getImageData(0, 0, 80, 64).data; };
    // 기본 글꼴(serif, sans-serif)은 한글이 없어 둘 다 같은 시스템 글꼴로 넘어가므로, 한글이 있는 서로 다른 글꼴 둘을 끝에 붙인다
    const FA = ', "AppleMyungjo", "Noto Serif CJK KR", serif', FB = ', "Apple SD Gothic Neo", "Noto Sans CJK KR", sans-serif';
    const same = (f, ch) => { const a = shot(f + FA, ch), b = shot(f + FB, ch);
      for(let i = 3; i < a.length; i += 4) if(a[i] !== b[i]) return false; return true; };
    for(const r of runs){
      const base = r.font.replace(/,\s*(serif|sans-serif|monospace)\s*$/, '');
      const fams = [...base.matchAll(/"([^"]+)"/g)].map(x => x[1]);
      const head = base.slice(0, base.indexOf('"'));
      for(const ch of new Set([...r.text])){
        if(!ch.trim()) continue;
        if(!same(base, ch)){ bad.push(ch + ' U+' + ch.codePointAt(0).toString(16) + ' in ' + r.font); continue; }
        for(const f of fams) if(same(head + '"' + f + '"', ch)){ (used[f] = used[f] || new Set()).add(ch); break; }
      }
    }
  }
  const cv = document.createElement('canvas');
  const t0 = performance.now();
  pl.renderAt(P, spec.k || 1, cv);
  const ms = performance.now() - t0;
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = ''; for(let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  cv.width = cv.height = 0;
  const u = {}; for(const [f, set] of Object.entries(used)) u[f] = [...set].join('');
  return { png: btoa(s), bad, used: u, ms };
}
"""


def art_key(spec):
    return hashlib.sha1(json.dumps(spec, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:12]


class Engine:
    """앱 개발 서버 페이지 하나를 열어 두고 그림을 그린다. 화면(앱 UI)은 찍지 않는다."""

    def __init__(self, url):
        from playwright.sync_api import sync_playwright
        self.pw = sync_playwright().start()
        self.b = self.pw.chromium.launch()
        pg = self.b.new_page(viewport={'width': 800, 'height': 600})
        pg.goto(url)
        pg.wait_for_function("document.fonts.status === 'loaded'")
        pg.wait_for_timeout(800)
        pg.evaluate(JS_MOD)
        self.pg = pg

    def render(self, spec):
        r = self.pg.evaluate(JS_RENDER, spec)
        if r['bad']:
            raise SystemExit('대체 글꼴로 그려지는 글자가 있음: ' + '; '.join(r['bad']))
        return base64.b64decode(r['png']), r

    def close(self):
        self.b.close(); self.pw.stop()


def art_specs(sb):
    """대본의 그림 정의. "like": 다른 그림을 바탕으로 값만 덮어씀."""
    out = {}
    A = sb['art']

    def get(n):
        if n in out:
            return out[n]
        a = dict(A[n])
        if 'like' in a:
            base = json.loads(json.dumps(get(a.pop('like'))))
            over = {**base.get('over', {}), **a.pop('over', {})}
            base.update(a); base['over'] = over
            a = base
        out[n] = a
        return a
    for n in A:
        if not n.startswith('#'):
            get(n)
    return out


def ensure_art(sb, work, names, url, force=False):
    specs = art_specs(sb)
    os.makedirs(f'{work}/art', exist_ok=True)
    todo = []
    for n in names:
        s = specs[n]
        k = art_key(s)
        path = f'{work}/art/{n}.png'
        tag = f'{work}/art/{n}.key'
        if force or not (os.path.exists(path) and os.path.exists(tag) and open(tag).read() == k):
            todo.append((n, s, path, tag, k))
    if todo:
        eng = Engine(url)
        try:
            for n, s, path, tag, k in todo:
                png, r = eng.render(s)
                open(path, 'wb').write(png); open(tag, 'w').write(k)
                note = '  '.join(f'{f}:{c}' for f, c in r['used'].items() if not f.startswith(('Gowun', 'Noto', 'Maru', 'Hahmlet')) or any(ord(x) < 0x1100 for x in c))
                print(f'  그림 {n}: {s["w"]}x{s["h"]} x{s.get("k", 1)}  {r["ms"]:.0f}ms  {note}', flush=True)
        finally:
            eng.close()
    return {n: f'{work}/art/{n}.png' for n in names}


# ---------------------------------------------------------------- 시각

def load_beats(sb):
    return [b['t'] for b in json.load(open(os.path.join(sb['_dir'], sb['beats'])))]


def tsec(v, beats):
    """시각: 숫자(초), "b16"(16번 박), "b14.5"(14번과 15번 박 사이 가운데, 8분음),
    "b16-0.1"/"b16+0.1"(박 앞뒤로 초)."""
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v)
    off = 0.0
    for sign in '+-':
        j = s.find(sign, 1)
        if j > 0:
            off = float(s[j:]); s = s[:j]; break
    x = float(s[1:])
    i = int(math.floor(x)); fr = x - i
    t = beats[i] + (beats[i + 1] - beats[i]) * fr if fr else beats[i]
    return t + off


def fr(t):
    return int(round(t * FPS))


# ---------------------------------------------------------------- 장면 그림(판) 만들기

def load_rgb(path):
    return Image.open(path).convert('RGB')


class Plates:
    """장면의 판: 영상 크기 x ss(여유 배율)로 바탕과 인쇄물을 합성해 둔 그림. 밀어 들어가기(push)는 이 판을 잘라 줄인다."""

    def __init__(self, sb, arts):
        self.sb, self.arts = sb, arts
        W, H = sb['size']
        self.ss = sb.get('ss', 1.25)
        self.PW, self.PH = round(W * self.ss), round(H * self.ss)
        self.cache = {}
        self.img = {}

    def art(self, n):
        if n not in self.img:
            self.img[n] = load_rgb(self.arts[n])
        return self.img[n]

    def full(self, n):
        im = self.art(n)
        if im.size != (self.PW, self.PH):
            # 화면과 비율이 같게 그렸으므로 크기만 맞춘다(비율이 다르면 가운데를 잘라 채움)
            r = max(self.PW / im.width, self.PH / im.height)
            w, h = round(im.width * r), round(im.height * r)
            im = im.resize((w, h), Image.LANCZOS).crop(((w - self.PW) // 2, (h - self.PH) // 2, (w - self.PW) // 2 + self.PW, (h - self.PH) // 2 + self.PH))
        return im

    def surface(self, shot, items):
        """바탕 위에 인쇄물들을 얹는다. item: art, x, y(가운데, 화면 비율), w(화면 너비 비율) 또는 h, rot(도)."""
        P = self.full(shot['surface']).copy()
        sh = shot.get('shadow', {})
        U = min(self.PW, self.PH)
        for it in items:
            im = self.art(it['art'])
            if 'w' in it:
                w = it['w'] * self.PW; h = w * im.height / im.width
            else:
                h = it['h'] * self.PH; w = h * im.width / im.height
            w, h = max(1, round(w)), max(1, round(h))
            pr = im.resize((w, h), Image.LANCZOS)
            pr = paper_edge(pr, U)
            rgba = pr.convert('RGBA')
            rot = it.get('rot', 0)
            if rot:
                rgba = rgba.rotate(rot, Image.BICUBIC, expand=True, fillcolor=(0, 0, 0, 0))
            cx, cy = it['x'] * self.PW, it['y'] * self.PH
            x0, y0 = round(cx - rgba.width / 2), round(cy - rgba.height / 2)
            drop_shadow(P, rgba.getchannel('A'), x0, y0, U, sh)
            P.paste(rgba, (x0, y0), rgba)
        lt = shot.get('light', 0.12)
        if lt:
            P = warm_light(P, lt, shot.get('lightAt', [0.42, 0.3]))
        return P

    def plate(self, shot, state):
        key = (id(shot), state)
        if key in self.cache:
            return self.cache[key]
        visible, swaps = state
        if shot['kind'] == 'full':
            n = dict(swaps).get(shot['art'], shot['art'])
            im = self.full(n)
        else:
            items = [dict(it, art=dict(swaps).get(it['art'], it['art'])) for j, it in enumerate(shot['items']) if j in visible]
            im = self.surface(shot, items)
        if len(self.cache) > 6:
            self.cache.pop(next(iter(self.cache)))
        self.cache[key] = im
        return im


def paper_edge(pr, U):
    """종이 가장자리: 위·왼쪽은 빛을 받아 아주 조금 밝게, 아래·오른쪽은 조금 어둡게 (두께가 느껴질 만큼만)."""
    a = np.asarray(pr).astype(np.float32)
    e = max(1, round(U * 0.0012))
    a[:e, :, :] = a[:e, :, :] * 0.8 + 255 * 0.2
    a[:, :e, :] = a[:, :e, :] * 0.85 + 255 * 0.15
    a[-e:, :, :] *= 0.72
    a[:, -e:, :] *= 0.8
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def drop_shadow(P, alpha, x0, y0, U, o):
    """부드러운 그림자 두 겹: 넓게 퍼지는 그림자(빛이 위에서 와서 아래로 조금 밀림)와 종이 바로 밑에 붙는 좁은 그림자."""
    col = tuple(o.get('color', [24, 16, 10]))
    layers = [(o.get('far', 0.34), U * o.get('farBlur', 0.016), U * o.get('farDy', 0.010)),
              (o.get('near', 0.45), U * 0.0025, U * 0.0018)]
    pad = int(U * 0.06)
    A = Image.new('L', (alpha.width + 2 * pad, alpha.height + 2 * pad), 0)
    A.paste(alpha, (pad, pad))
    for op, blur, dy in layers:
        S = A.filter(ImageFilter.GaussianBlur(blur))
        S = S.point(lambda v, op=op: int(v * op))
        P.paste(Image.new('RGB', S.size, col), (x0 - pad, round(y0 - pad + dy)), S)


def warm_light(P, amt, at):
    """백열등 같은 빛: 한쪽 위에서 비추는 듯 가운데가 밝고 가장자리로 갈수록 조금 어둡고 따뜻하게."""
    W, H = P.size
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.sqrt(((xx / W - at[0]) / 0.9) ** 2 + ((yy / H - at[1]) / 1.1) ** 2)
    f = 1 - amt * np.clip(d, 0, 1.3) ** 1.6
    a = np.asarray(P).astype(np.float32)
    m = f[..., None] * (1 - (1 - f)[..., None] * np.array([0, 0.15, 0.4], np.float32))   # 어두워지는 곳일수록 푸른 기를 덜어 따뜻하게
    return Image.fromarray(np.clip(a * m, 0, 255).astype(np.uint8))


# ---------------------------------------------------------------- 프레임

class Timeline:
    def __init__(self, sb):
        self.sb = sb
        beats = load_beats(sb)
        self.beats = beats
        self.N = fr(sb['end'])
        shots = sb['shots']
        for s in shots:
            s['_f0'] = fr(tsec(s['t'], beats))
            for it in s.get('items', []):
                it['_f'] = fr(tsec(it['t'], beats)) if 't' in it else None
            for sn in s.get('snaps', []):
                sn['_f'] = fr(tsec(sn['t'], beats))
            if 'fade' in s:
                s['_fade'] = [tsec(x, beats) for x in s['fade']]
        for a, b in zip(shots, shots[1:] + [None]):
            a['_f1'] = b['_f0'] if b else self.N
        self.shots = shots

    def at(self, f):
        s = [x for x in self.shots if x['_f0'] <= f][-1]
        vis = tuple(j for j, it in enumerate(s.get('items', [])) if it['_f'] is None or it['_f'] <= f)
        swaps = tuple((sn['from'], sn['to']) for sn in s.get('snaps', []) if sn['_f'] <= f < sn['_f'] + sn.get('frames', 2))
        return s, (vis, swaps)


def frame(tl, plates, f):
    W, H = tl.sb['size']
    s, state = tl.at(f)
    P = plates.plate(s, state)
    z0, z1 = s.get('push', [1, 1])
    u = (f - s['_f0']) / max(1, s['_f1'] - 1 - s['_f0'])
    z = z0 + (z1 - z0) * u
    fx, fy = s.get('focus', [0.5, 0.5])
    bw, bh = P.width / z, P.height / z
    x0 = min(max(fx * P.width - bw / 2, 0), P.width - bw)
    y0 = min(max(fy * P.height - bh / 2, 0), P.height - bh)
    im = P.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + bw, y0 + bh))
    if '_fade' in s:
        t = f / FPS
        a, b = s['_fade']
        k = min(max((t - a) / (b - a), 0), 1)
        if k > 0:
            col = tuple(s.get('fadeTo', [0, 0, 0]))
            im = Image.blend(im, Image.new('RGB', im.size, col), k)
    return im


def encode(sb, arts, out):
    tl = Timeline(sb)
    plates = Plates(sb, arts)
    W, H = sb['size']
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
           '-c:v', 'libx264', '-crf', str(sb.get('crf', 17)), '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    last = None
    for f in range(tl.N):
        im = frame(tl, plates, f)
        p.stdin.write(im.tobytes())
        if f % 60 == 0:
            print(f'  프레임 {f}/{tl.N}', flush=True)
    p.stdin.close(); p.wait()
    if p.returncode:
        raise SystemExit('ffmpeg 실패')
    # 장면 표
    print_table(tl)


def beat_name(beats, t):
    """시각에 가장 가까운 박 이름 (b16, 4분의 1박 단위까지: b14.75). 마디.박도 같이."""
    best = None
    for i in range(len(beats) - 1):
        for q in (0, 0.25, 0.5, 0.75):
            bt = beats[i] + (beats[i + 1] - beats[i]) * q
            if best is None or abs(bt - t) < abs(best[1] - t):
                best = (i + q, bt)
    i, bt = best
    if abs(bt - t) > 0.02:
        return '-', ''
    n = f'b{i:g}'
    bar, beat = int(i) // 4 + 1, int(i) % 4 + 1
    return n, f'{bar}.{beat}' + (f'+{i - int(i):g}' if i != int(i) else '')


def print_table(tl):
    print('장면 표 (시각, 프레임, 박, 마디.박, 장면):')
    for s in tl.shots:
        t = s['_f0'] / FPS
        n, bb = beat_name(tl.beats, tsec(s['t'], tl.beats)) if s['t'] != 0 else ('-', '')
        print(f"  {t:7.3f}s  f{s['_f0']:4d}  {n:7s} {bb:7s} {s.get('name', '')}")


def check(sb, video):
    """완성 파일에서 화면이 크게 바뀌는 프레임을 찾아 대본의 장면 시작(과 리소 어긋남 순간)과 맞춰 본다."""
    tl = Timeline(sb)
    W, H = 160, round(160 * sb['size'][1] / sb['size'][0])
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', video, '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
                         capture_output=True, check=True).stdout
    v = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
    n = len(v)
    d = np.abs(np.diff(v, axis=0)).mean(axis=(1, 2))   # d[i]: 프레임 i -> i+1
    want = {s['_f0']: s.get('name', '') for s in tl.shots if s['_f0'] > 0}
    for s in tl.shots:
        for sn in s.get('snaps', []):
            want[sn['_f']] = (want.get(sn['_f'], '') + ' (리소 어긋남)').strip()
            want[sn['_f'] + sn.get('frames', 2)] = s.get('name', '') + ' (어긋남 끝)'
        for it in s.get('items', []):
            if it['_f'] is not None and it['_f'] > s['_f0']:
                want[it['_f']] = s.get('name', '') + ' (한 장 더 놓임)'
    fading = set()
    for s in tl.shots:
        if '_fade' in s:
            fading |= set(range(fr(s['_fade'][0]), tl.N + 1))
    found = [i + 1 for i in range(len(d)) if d[i] > 1.0]
    print(f'프레임 수 {n}, 길이 {n / FPS:.3f}s')
    bad = 0
    for f in sorted(want):
        near = [g for g in found if abs(g - f) <= 1]
        t = f / FPS
        bn, _ = beat_name(tl.beats, t)
        ok = 'OK ' if near else '없음'
        if not near: bad += 1
        print(f'  {ok} 바뀜 f{near[0] if near else "-"}  예정 f{f} {t:7.3f}s  {bn:7s} {want[f]}  (차이 {d[f - 1]:.1f})')
    extra = [g for g in found if all(abs(g - f) > 1 for f in want) and g not in fading]
    print('  예정에 없는 큰 변화:', extra if extra else '없음', f' (끝 페이드 f{min(fading) if fading else "-"}부터는 뺌)')
    return bad == 0 and not extra and n == tl.N


# ---------------------------------------------------------------- 실행

def shot_arts(s):
    out = [s['art']] if 'art' in s else []
    if 'surface' in s: out.append(s['surface'])
    out += [it['art'] for it in s.get('items', [])]
    out += [sn['to'] for sn in s.get('snaps', [])]
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('storyboard'); ap.add_argument('out', nargs='?')
    ap.add_argument('--url', default=os.environ.get('TEXLAB_URL', 'http://localhost:5173/'))
    ap.add_argument('--work'); ap.add_argument('--song')
    ap.add_argument('--art'); ap.add_argument('--frame'); ap.add_argument('--stills')
    ap.add_argument('--force', action='store_true'); ap.add_argument('--check')
    a = ap.parse_args()
    sb = json.load(open(a.storyboard))
    sb['_dir'] = os.path.dirname(os.path.abspath(a.storyboard))
    work = a.work or ((a.out or a.storyboard) + '.work')
    if a.check:
        sys.exit(0 if check(sb, a.check) else 1)
    if a.art:
        names = list(art_specs(sb)) if a.art == 'all' else a.art.split(',')
        ensure_art(sb, work, names, a.url, a.force)
        return
    names = sorted({n for s in sb['shots'] for n in shot_arts(s)} | set(sb.get('stills', [])))
    arts = ensure_art(sb, work, names, a.url, a.force)
    if a.frame:
        tl = Timeline(sb); plates = Plates(sb, arts)
        for t in a.frame.split(','):
            f = fr(tsec(t if t.startswith('b') else float(t), tl.beats))
            frame(tl, plates, f).save(f'{work}/frame-{t}.png')
            print(f'{work}/frame-{t}.png')
        return
    if a.stills:
        os.makedirs(a.stills, exist_ok=True)
        for i, n in enumerate(sb.get('stills', [])):
            load_rgb(arts[n]).save(f'{a.stills}/{i + 1:02d}-{n}.jpg', quality=92)
        return
    encode(sb, arts, a.out)
    check(sb, a.out)
    if a.song:
        pre = a.out[:-4] + '-preview-audio.mp4'
        subprocess.run([sys.executable, os.path.join(HERE, 'mux.py'), a.out, a.song, pre], check=True)


if __name__ == '__main__':
    main()
