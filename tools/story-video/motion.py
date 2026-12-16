# 2026-12-15 세 번째 영상 "인쇄가 움직인다": 다 그린 그림을 움직이는 대신, 앱 엔진이 값을 바꿔 가며 프레임마다 새로 그린다.
# 잉크 판이 한 색씩 내려앉고, 어긋난 판이 제자리로 맞고, 망점 하나가 큰 원이 되고, 시드가 바뀌며 모양이 넘어간다.
#
# 사용법:
#   python3 motion.py 대본.json 결과.mp4 [--url 주소] [--work 작업폴더] [--song 곡.wav] [--from 초 --to 초]
#       대본의 값대로 프레임마다 엔진으로 그리고(같은 값은 한 번만 그려 작업폴더/r/에 PNG로 둠), 바탕 위에 얹어
#       소리 없는 mp4를 만든다. 끝나면 --check, --safe(대본에 "zones"가 있을 때), --seam을 바로 돌린다.
#       --song을 주면 곡을 0:00부터 입힌 확인용(결과-preview-audio.mp4)도 만든다. --from/--to는 그 구간만(시험용).
#   python3 motion.py 대본.json --looks 이름[,이름...]|all [--at 초]   그림(look)만 그려 작업폴더/looks/에 저장하고 한 장에 모음
#   python3 motion.py 대본.json --frames 초[,초...]                     그 시각의 완성 프레임을 PNG로
#   python3 motion.py 대본.json --check 영상.mp4     컷과 판이 바뀌는 순간이 계획한 프레임(박자, 실제 소리의 onset)에 1프레임 안으로 오는지
#   python3 motion.py 대본.json --safe 영상.mp4      세로판: 모든 프레임에서 릴스 화면이 가리는 칸에 바탕색 아닌 픽셀(글자, 도형)이 있는지
#   python3 motion.py 대본.json --seam 영상.mp4      마지막 프레임과 첫 프레임이 얼마나 비슷한지(반복 재생 이음매)와 두 장을 나란히 그린 그림
#   python3 motion.py 대본.json --table              장면 표(시각, 프레임, 맞춘 소리)만 출력
#   python3 motion.py 대본.json --glyphs             모든 프레임에 나오는 글자·글꼴 조합마다 대체 글꼴 검사만 다시 한다(그림은 안 그림)
#
# 앱 개발 서버 주소: --url 또는 환경 변수 TEXLAB_URL (기본 http://localhost:5173/).
# 필요한 것: playwright(+chromium), Pillow, numpy, ffmpeg. 경로는 대본 파일 기준 상대 경로.
import sys, os, json, hashlib, base64, subprocess, math, argparse, io
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30

# ---------------------------------------------------------------- 엔진

JS_MOD = """() => {
  window.__mod = p => { const hit = performance.getEntriesByType('resource').map(e => e.name).find(n => new URL(n).pathname === p);
    return import(hit || p); };
  window.__fontsDone = new Set();
}"""

# 값 만들기는 results.py와 같다: 기본값 -> 프리셋 -> 팔레트 -> 리소 잉크 세트 -> 덮어쓸 값.
# 글꼴은 글자·글꼴 조합이 처음 나올 때만 불러오고 대체 글꼴 검사도 그때 한 번 한다.
JS_RENDER = """
async (spec) => {
  const m = await __mod('/src/state/params.js');
  const pal = await __mod('/src/state/palettes.js');
  const pl = await __mod('/src/engine/pipeline.js');
  const fl = await __mod('/src/engine/fontload.js');
  const src = await __mod('/src/engine/source.js');
  const lk = await __mod('/src/engine/lockup.js');
  const tx = await __mod('/src/engine/text.js');
  const fg = await __mod('/src/engine/figure.js');
  // 앱에서 뺀 모양: 이 영상(2026-12-15)을 다시 그릴 수 있게 값을 여기 둔다
  const RETIRED = { bigDisc: {
    seed: 3,
    srcMode:"figure", figKind:"disc", figX:56, figY:47, figSize:78, figWander:0.6,
    srcBg:"#f1e8d6", srcC1:"#ff6c2f",
    printMode:"riso", risoCount:2, risoInk1:"#ff6c2f", risoInk2:"#1d1b1a", paper:"#f1e8d6",
    misreg:2.5, risoGrain:0.28, risoMottle:0.22, risoTooth:0.2,
    textOn:true, textPlace:"source", textLayout:"swiss", textFont:"grotesk", textSpread:0.35,
    text:"11.07\\nTYPE", textTop:"가을 디자인 강연 2026", textSub:"제4회 · 활자와 종이의 비례",
    textTopR:"11.07–11.28 매주 토", textBody:"14:00–16:30\\n을지로 4가 3층 강당\\n연사 강도훈 · 정혜린 · 최서연\\n수강료 15,000원, 선착순 40명",
    textFoot:"을지로활자연구회", textFootR:"등록 10.20부터",
    textInkAuto:false, textColor:"#1d1b1a", textAccentOn:false,
  } };
  const base = spec.preset ? (m.PRESETS[spec.preset] || RETIRED[spec.preset]) : {};
  if(!base) throw new Error('no preset ' + spec.preset);
  let P = { ...m.DEFAULTS, ...base };
  const ov = spec.over || {};
  for(const k of ['srcMode', 'htOn', 'printMode']) if(k in ov) P[k] = ov[k];
  if(spec.palette) P = pal.applyPalette(P, spec.palette);
  if(spec.riso) pal.applyRisoSet(P, spec.riso);
  Object.assign(P, ov, { width: spec.w, height: spec.h });
  for(const k of Object.keys(ov)) if(!(k in m.DEFAULTS)) throw new Error('unknown param ' + k);
  const fkey = JSON.stringify(Object.entries(P).filter(([k]) => k.startsWith('text') || k === 'figKind' || k === 'srcMode'));
  const bad = [];
  if(!__fontsDone.has(fkey)){
    await document.fonts.ready;
    await fl.ensureFonts(P); await fl.ensureFonts(P);
    src.bumpFontGen();
    // 대체 글꼴 검사(results.py와 같은 방법): 끝에 서로 다른 한글 글꼴을 붙여 두 번 그려 픽셀이 다르면 정한 글꼴에 없는 글자
    const runs = [];
    if(P.textOn) runs.push(...(lk.isLockup(P) ? lk.lockupRuns(P) : [{ font: tx.textFontSpec(P, 40), text: P.text }]));
    runs.push(...fg.figureRuns(P));
    const cv0 = document.createElement('canvas'); cv0.width = 80; cv0.height = 64;
    const c = cv0.getContext('2d', { willReadFrequently: true });
    const shot = (f, ch) => { c.clearRect(0, 0, 80, 64); c.font = f; c.fillStyle = '#000'; c.fillText(ch, 10, 48);
      return c.getImageData(0, 0, 80, 64).data; };
    const FA = ', "AppleMyungjo", "Noto Serif CJK KR", serif', FB = ', "Apple SD Gothic Neo", "Noto Sans CJK KR", sans-serif';
    const eq = (a, b) => { for(let i = 3; i < a.length; i += 4) if(a[i] !== b[i]) return false; return true; };
    // 한글 글꼴 둘이 모두 없는 기호(예: ☃)는 둘 다 같은 시스템 기호 글꼴로 넘어가 같아 보이므로, macOS의 LastResort(모든 글자를
    // 빈 상자로 그리는 글꼴)를 붙인 판과도 비교한다. LastResort가 없는 리눅스에서는 이 비교가 늘 같게 나와 아무것도 막지 않는다
    const same = (f, ch) => eq(shot(f + FA, ch), shot(f + FB, ch)) &&
      eq(shot(f + ', "LastResort"', ch), shot(f + ', "Apple SD Gothic Neo", "Apple Symbols", sans-serif', ch));
    for(const r of runs){
      const base = r.font.replace(/,\\s*(serif|sans-serif|monospace)\\s*$/, '');
      for(const ch of new Set([...String(r.text)])){
        if(!ch.trim()) continue;
        if(!same(base, ch)) bad.push(ch + ' U+' + ch.codePointAt(0).toString(16) + ' in ' + r.font);
      }
    }
    __fontsDone.add(fkey);
  }
  if(spec.checkOnly) return { png: '', bad };
  const cv = pl.renderAt(P, spec.k || 1);
  const png = cv.toDataURL('image/png').split(',')[1];
  cv.width = cv.height = 0;
  return { png, bad };
}
"""


class Engine:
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
        return base64.b64decode(r['png'])

    def close(self):
        self.b.close(); self.pw.stop()


class Renders:
    """같은 값의 그림은 한 번만 그린다(작업폴더/r/<값의 해시>.png). 엔진은 처음 필요할 때 연다."""

    def __init__(self, work, url):
        self.dir = f'{work}/r'; os.makedirs(self.dir, exist_ok=True)
        self.url, self.eng, self.mem, self.n = url, None, {}, 0

    def get(self, spec):
        key = hashlib.sha1(json.dumps(spec, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        if key in self.mem:
            return self.mem[key]
        path = f'{self.dir}/{key}.png'
        if not os.path.exists(path):
            if self.eng is None:
                self.eng = Engine(self.url)
            open(path, 'wb').write(self.eng.render(spec)); self.n += 1
        im = Image.open(path).convert('RGB')
        if len(self.mem) > 24:
            self.mem.pop(next(iter(self.mem)))
        self.mem[key] = im
        return im

    def close(self):
        if self.eng:
            self.eng.close()


# ---------------------------------------------------------------- 시각

class Clock:
    """시각 표기: 숫자(초), "b16"(16번 박), "b14.5"(박 사이), "b16+0.1", "o9.625"(9.625초에 가장 가까운 실제 onset, 0.1초 안)."""

    def __init__(self, sb):
        d = sb['_dir']
        self.beats = [b['t'] for b in json.load(open(os.path.join(d, sb['beats'])))]
        self.onsets = json.load(open(os.path.join(d, sb['accents']))) if sb.get('accents') else []

    def sec(self, v):
        return self.ref(v)[0]

    def ref(self, v):
        """(초, 무엇에 맞췄는지 설명)"""
        if isinstance(v, (int, float)):
            return float(v), ''
        s = str(v); off = 0.0
        for sign in '+-':
            j = s.find(sign, 1)
            if j > 0:
                off = float(s[j:]); s = s[:j]; break
        x = float(s[1:])
        if s[0] == 'o':
            near = min(self.onsets, key=lambda o: abs(o['t'] - x))
            if abs(near['t'] - x) > 0.1:
                raise SystemExit(f'{v}: 0.1초 안에 onset이 없음')
            k = near['kind'] + (' 노래 시작' if near.get('vocal') else '')
            return near['t'] + off, f"onset {near['t']:.3f} {k} (b{near['beat']:g})"
        i = int(math.floor(x)); fr_ = x - i
        t = self.beats[i] + (self.beats[i + 1] - self.beats[i]) * fr_ if fr_ else self.beats[i]
        return t + off, f'박 b{x:g} {t:.3f} (마디 {i // 4 + 1}.{i % 4 + 1}' + (f'+{fr_:g}' if fr_ else '') + ')'


def fr(t):
    return int(round(t * FPS))


EASE = {
    'step': lambda u: 1.0 if u >= 1 else 0.0,
    'linear': lambda u: u,
    'in': lambda u: u * u,
    'out': lambda u: 1 - (1 - u) ** 2,
    'inout': lambda u: 3 * u * u - 2 * u ** 3,
    'in3': lambda u: u ** 3,
}


def mix(a, b, u):
    if isinstance(a, bool) or isinstance(b, bool) or not isinstance(a, (int, float)) or not isinstance(b, (int, float)):
        return b if u >= 1 else a
    if isinstance(a, str) and a.startswith('#'):
        return b if u >= 1 else a
    return a + (b - a) * u


def mixcol(a, b, u):
    pa = [int(a[i:i + 2], 16) for i in (1, 3, 5)]; pb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * u):02x}' for x, y in zip(pa, pb))


# ---------------------------------------------------------------- 대본

def looks_of(sb):
    out = {}
    L = sb['looks']

    def get(n):
        if n in out:
            return out[n]
        a = json.loads(json.dumps(L[n]))
        if 'like' in a:
            base = json.loads(json.dumps(get(a.pop('like'))))
            over = {**base.get('over', {}), **a.pop('over', {})}
            base.update(a); base['over'] = over
            a = base
        out[n] = a
        return a
    for n in L:
        if not n.startswith('#'):
            get(n)
    return out


class Timeline:
    def __init__(self, sb):
        self.sb = sb
        self.clock = Clock(sb)
        self.looks = looks_of(sb)
        self.N = fr(sb['end'])
        self.shots = sb['shots']
        for s in self.shots:
            s['_t0'], s['_why'] = self.clock.ref(s['t'])
            s['_f0'] = fr(s['_t0'])
            for k in s.get('keys', []):
                k['_t'], k['_why'] = self.clock.ref(k['t'])
                k['_f'] = fr(k['_t'])
            s['_keys'] = sorted(s.get('keys', []), key=lambda k: k['_f'])
            if s['look'] not in self.looks:
                raise SystemExit(f"없는 그림 {s['look']}")
        for a, b in zip(self.shots, self.shots[1:] + [None]):
            a['_f1'] = b['_f0'] if b else self.N

    def shot(self, f):
        return [s for s in self.shots if s['_f0'] <= f][-1]

    def drawing(self, s, f):
        """둘씩(on twos): 마지막 사건(컷, 값 바꿈) 뒤로 2프레임마다 한 번만 새로 그린다. 사건은 제 프레임에 그대로."""
        on = s.get('on', self.sb.get('on', 2))
        b = max([s['_f0']] + [k['_f'] for k in s['_keys'] if k['_f'] <= f])
        return b + on * ((f - b) // on)

    def params(self, s, f):
        """그 프레임의 값: 값마다 앞뒤 키 사이를 키의 ease로 잇는다(앞 키가 없으면 그림의 값 그대로)."""
        t = f / FPS
        val = {}
        tracks = {}
        for k in s['_keys']:
            for p, v in k.get('set', {}).items():
                tracks.setdefault(p, []).append((k['_f'], v, k.get('ease', 'step')))
        for p, tr in tracks.items():
            prev = [x for x in tr if x[0] <= f]
            nxt = [x for x in tr if x[0] > f]
            if not prev:
                continue                      # 첫 키 전: 그림 값 그대로
            a = prev[-1]
            if not nxt:
                val[p] = a[1]; continue
            b = nxt[0]
            u = EASE[b[2]]((f - a[0]) / (b[0] - a[0]))
            if isinstance(a[1], str) and a[1].startswith('#') and isinstance(b[1], str) and b[2] != 'step':
                val[p] = mixcol(a[1], b[1], u)
            else:
                val[p] = mix(a[1], b[1], u)
        return val

    def spec(self, s, f):
        """엔진에 넘길 그림 값 + 놓을 자리"""
        L = self.looks[s['look']]
        fd = self.drawing(s, f)
        v = self.params(s, fd)
        place = {k: v.pop(k) for k in list(v) if k.startswith('_')}   # _x, _y: 시트를 옮김(프레임 px)
        over = {**L.get('over', {}), **v}
        for k in ('figX', 'figY', 'figSize', 'figAngle', 'misreg', 'textBleed', 'figWander'):
            if isinstance(over.get(k), float):
                over[k] = round(over[k], 3)
        return fd, {'preset': L.get('preset'), 'palette': L.get('palette'), 'riso': L.get('riso'),
                    'w': L['w'], 'h': L['h'], 'over': over}, place


# ---------------------------------------------------------------- 프레임 합성

def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def sheet_rect(sb, s, L):
    """시트(인쇄물)를 놓을 자리: 무대(stage) 안에 비율을 지켜 가장 크게, 가운데. shot["fit"]으로 줄일 수 있음."""
    x0, y0, x1, y1 = s.get('stage', sb['stage'])
    sc = min((x1 - x0) / L['w'], (y1 - y0) / L['h']) * s.get('fit', 1)
    w, h = round(L['w'] * sc), round(L['h'] * sc)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return round(cx - w / 2), round(cy - h / 2), w, h


def weave(fd, amp, seed=0):
    """게이트 흔들림: 그림 한 장(drawing)마다 정해진 작은 어긋남. 같은 그림이 이어지는 동안은 그대로."""
    if not amp:
        return 0, 0
    h = hashlib.md5(f'{seed}:{fd}'.encode()).digest()
    return round((h[0] / 255 - 0.5) * 2 * amp), round((h[1] / 255 - 0.5) * 2 * amp)


def round_mask(w, h, r):
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=255)
    return m


def compose(tl, R, f):
    sb = tl.sb
    W, H = sb['size']
    s = tl.shot(f)
    L = tl.looks[s['look']]
    fd, spec, place = tl.spec(s, f)
    x, y, w, h = sheet_rect(sb, s, L)
    spec['k'] = w / L['w']
    im = R.get(spec)
    ground = s.get('ground', sb['ground'])
    F = Image.new('RGB', (W, H), hexrgb(ground))
    dx, dy = weave(fd, s.get('weave', sb.get('weave', 0)))
    px, py = x + dx + round(place.get('_x', 0)), y + dy + round(place.get('_y', 0))
    if im.size != (w, h):
        px += (w - im.width) // 2; py += (h - im.height) // 2
    rad = s.get('radius', 0)
    if rad:
        F.paste(im, (px, py), round_mask(im.width, im.height, round(rad * im.width)))
    else:
        F.paste(im, (px, py))
    return F


# ---------------------------------------------------------------- 인코딩과 검사

def encode(sb, tl, R, out, f0=0, f1=None):
    W, H = sb['size']
    f1 = tl.N if f1 is None else f1
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
           '-c:v', 'libx264', '-crf', str(sb.get('crf', 17)), '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for f in range(f0, f1):
        p.stdin.write(compose(tl, R, f).tobytes())
        if f % 60 == 0:
            print(f'  프레임 {f}/{f1}  (새로 그린 그림 {R.n})', flush=True)
    p.stdin.close(); p.wait()
    if p.returncode:
        raise SystemExit('ffmpeg 실패')


def events(tl):
    """계획한 화면 변화: 컷(장면 시작)과 "mark"가 붙은 키(판이 내려앉음, 판이 맞음, 시드 넘김)."""
    ev = []
    for s in tl.shots:
        if s['_f0'] > 0:
            ev.append((s['_f0'], s['_t0'], 'cut', s.get('name', s['look']), s['_why']))
        for k in s['_keys']:
            if k.get('mark') and k['_f'] > s['_f0']:
                ev.append((k['_f'], k['_t'], 'accent', s.get('name', s['look']) + ' · ' + k['mark'], k['_why']))
    return sorted(ev)


def table(tl):
    print('장면 표 (프레임, 시각, 종류, 장면, 맞춘 소리, 프레임과 소리의 차이):')
    for f, t, kind, name, why in [(0, 0.0, 'cut', tl.shots[0].get('name', ''), '')] + events(tl):
        print(f'  f{f:4d} {f / FPS:7.3f}s  {kind:6s} {name:34s} {why:40s} {(f / FPS - t) * 1000:+5.0f}ms')


def gray_frames(video, W, H, sw=270):
    sh = round(sw * H / W)
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', video, '-vf', f'scale={sw}:{sh}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, sh, sw).astype(np.float32)


def check(sb, tl, video):
    """완성 파일에서 화면이 바뀌는 프레임을 찾아 계획(컷, 판 바뀜)과 맞춘다. 변화가 계획 프레임 ±1 안에서 가장 커야 OK.
    그리고 그 프레임 시각이 맞춘 소리(박 또는 onset)와 1프레임(33ms) 안인지 본다."""
    W, H = sb['size']
    v = gray_frames(video, W, H)
    n = len(v)
    d = np.r_[0, np.abs(np.diff(v, axis=0)).mean(axis=(1, 2))]   # d[f]: 프레임 f-1 -> f
    ok_all = n == tl.N
    print(f'프레임 수 {n} (계획 {tl.N}), 길이 {n / FPS:.3f}s')
    for f, t, kind, name, why in events(tl):
        win = range(max(1, f - 2), min(n, f + 3))
        g = max(win, key=lambda i: d[i])
        okf = abs(g - f) <= 1 and d[g] > 0.6
        okm = abs(g / FPS - t) <= 1 / FPS + 1e-6
        ok_all &= okf and okm
        print(f"  {'OK ' if okf and okm else '틀림'} {kind:6s} 계획 f{f:4d} 찾은 f{g:4d} (변화 {d[g]:5.1f})  {name:34s} {why:38s} 소리와 차이 {(g / FPS - t) * 1000:+4.0f}ms")
    return ok_all


def zones_px(sb):
    W, H = sb['size']
    return [(round(z['x'] * W), round(z['y'] * H), round((z['x'] + z['w']) * W), round((z['y'] + z['h']) * H), z.get('label', '')) for z in sb['zones']]


def safe(sb, tl, video):
    """릴스가 가리는 칸(src/state/formats.js SAFE_ZONES 'reels' 값을 대본 "zones"에 옮겨 둠)에 바탕색이 아닌 픽셀이 있는 프레임을 센다.
    인쇄물(글자, 도형 모두)은 시트 위에만 있으므로, 가리는 칸이 바탕색뿐이면 그 칸에 글자도 핵심 도형도 없다."""
    W, H = sb['size']
    raw = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-i', video, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    Z = zones_px(sb)
    bad = []
    worst = 0
    f = 0
    while True:
        buf = raw.stdout.read(W * H * 3)
        if len(buf) < W * H * 3:
            break
        a = np.frombuffer(buf, np.uint8).reshape(H, W, 3).astype(np.int16)
        s = tl.shot(f)
        g = np.array(hexrgb(s.get('ground', sb['ground'])), np.int16)
        cnt = 0
        for x0, y0, x1, y1, _ in Z:
            dev = np.abs(a[y0:y1, x0:x1] - g).max(axis=2)
            cnt += int((dev > 40).sum())
            worst = max(worst, int(dev.max()))
        if cnt > 0:
            bad.append((f, cnt))
        f += 1
    raw.wait()
    print(f'가리는 칸 검사: {f}프레임 중 바탕색 아닌 픽셀(차이 40 넘음)이 있는 프레임 {len(bad)}개. 가리는 칸 안 가장 큰 색 차이 {worst} (40 아래는 압축 잡음)')
    for b in bad[:20]:
        print(f'  f{b[0]} {b[0] / FPS:.3f}s  픽셀 {b[1]}')
    return not bad


def seam(sb, video, out_png):
    W, H = sb['size']
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', video, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    v = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
    a, b = v[-1].astype(np.float32), v[0].astype(np.float32)
    mse = ((a - b) ** 2).mean()
    psnr = 99 if mse == 0 else 10 * math.log10(255 ** 2 / mse)
    mad = np.abs(a - b).mean()
    # 비교용: 영상 안 보통 프레임 간 차이(정지 구간 제외 전체 평균)
    dd = [np.abs(v[i + 1].astype(np.float32) - v[i].astype(np.float32)).mean() for i in range(0, len(v) - 1, 5)]
    print(f'이음매(마지막 f{len(v) - 1} -> 첫 f0): 평균 픽셀 차이 {mad:.2f}/255, PSNR {psnr:.1f}dB. 영상 안 이웃 프레임 차이 평균 {np.mean(dd):.2f}, 컷 프레임 수준 {np.percentile(dd, 98):.1f}')
    sw = 540
    sh = round(sw * H / W)
    S = Image.new('RGB', (sw * 2 + 30, sh + 50), (30, 30, 30))
    S.paste(Image.fromarray(v[-1]).resize((sw, sh), Image.LANCZOS), (10, 40))
    S.paste(Image.fromarray(v[0]).resize((sw, sh), Image.LANCZOS), (sw + 20, 40))
    d = ImageDraw.Draw(S)
    try:
        from PIL import ImageFont
        font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 18)
    except Exception:
        font = None
    d.text((10, 10), f'last frame f{len(v) - 1}', fill=(255, 220, 0), font=font)
    d.text((sw + 20, 10), f'first frame f0   PSNR {psnr:.1f} dB', fill=(255, 220, 0), font=font)
    S.save(out_png, quality=92)
    print(out_png)
    return psnr


# ---------------------------------------------------------------- 실행

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('storyboard'); ap.add_argument('out', nargs='?')
    ap.add_argument('--url', default=os.environ.get('TEXLAB_URL', 'http://localhost:5173/'))
    ap.add_argument('--work'); ap.add_argument('--song')
    ap.add_argument('--looks'); ap.add_argument('--frames')
    ap.add_argument('--check'); ap.add_argument('--safe'); ap.add_argument('--seam'); ap.add_argument('--table', action='store_true')
    ap.add_argument('--glyphs', action='store_true')
    ap.add_argument('--from', dest='t0', type=float); ap.add_argument('--to', dest='t1', type=float)
    a = ap.parse_args()
    sb = json.load(open(a.storyboard))
    sb['_dir'] = os.path.dirname(os.path.abspath(a.storyboard))
    work = a.work or ((a.out or a.storyboard) + '.work')
    tl = Timeline(sb)
    if a.table:
        table(tl); return
    if a.check:
        sys.exit(0 if check(sb, tl, a.check) else 1)
    if a.safe:
        sys.exit(0 if safe(sb, tl, a.safe) else 1)
    if a.seam:
        seam(sb, a.seam, a.seam[:-4] + '-seam.jpg'); return
    if a.glyphs:
        seen = {}
        for f in range(tl.N):
            _, sp, _ = tl.spec(tl.shot(f), f)
            key = json.dumps([sp['preset'], {k: v for k, v in sp['over'].items() if k.startswith('text') or k.startswith('fig')}], sort_keys=True, ensure_ascii=False)
            seen.setdefault(key, sp)
        eng = Engine(a.url)
        try:
            for sp in seen.values():
                eng.render(dict(sp, checkOnly=True))      # 대체 글꼴이 있으면 여기서 멈춘다
        finally:
            eng.close()
        print(f'대체 글꼴 검사: 글자·글꼴 조합 {len(seen)}개, 대체 글꼴로 그려지는 글자 없음')
        return
    R = Renders(work, a.url)
    try:
        if a.looks:
            os.makedirs(f'{work}/looks', exist_ok=True)
            names = list(tl.looks) if a.looks == 'all' else a.looks.split(',')
            for n in names:
                L = tl.looks[n]
                im = R.get({'preset': L.get('preset'), 'palette': L.get('palette'), 'riso': L.get('riso'), 'w': L['w'], 'h': L['h'],
                            'over': L.get('over', {}), 'k': L.get('k', 1)})
                im.save(f'{work}/looks/{n}.png')
                print(f'{work}/looks/{n}.png')
            return
        if a.frames:
            for t in a.frames.split(','):
                f = fr(tl.clock.sec(t if t[0] in 'bo' else float(t)))
                compose(tl, R, f).save(f'{work}/frame-{t}.png')
                print(f'{work}/frame-{t}.png')
            return
        f0 = fr(a.t0) if a.t0 is not None else 0
        f1 = fr(a.t1) if a.t1 is not None else None
        encode(sb, tl, R, a.out, f0, f1)
        print(f'새로 그린 그림 {R.n}장')
    finally:
        R.close()
    if f0 == 0 and f1 is None:
        table(tl)
        check(sb, tl, a.out)
        if sb.get('zones'):
            safe(sb, tl, a.out)
        seam(sb, a.out, a.out[:-4] + '-seam.jpg')
        if a.song:
            subprocess.run([sys.executable, os.path.join(HERE, 'mux.py'), a.out, a.song, a.out[:-4] + '-preview-audio.mp4'], check=True)


if __name__ == '__main__':
    main()
