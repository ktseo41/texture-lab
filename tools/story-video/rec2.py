# 사용법: python3 rec2.py storyboards/2026-12-14-vertical.json out.mp4 [--url http://localhost:5173/] [--to 초] [--keep]
# 2026-12 판. 음악 박자에 맞춘 "시각표" 대본으로 앱 화면을 한 프레임씩 찍어 묶는다 (소리 없는 mp4).
# 앱 개발 서버(npm run dev)가 떠 있어야 한다. 주소: --url > 환경 변수 TEXLAB_URL > http://localhost:5173/
# --to 초: 그 시각까지만 찍음(빨리 확인할 때). --keep: 프레임 PNG 폴더(out.mp4.work)를 지우지 않고 둠.
#
# 대본(JSON):
#  layout   "v"(세로 1080x1920, 모바일 배치) | "h"(가로 1920x1080, 데스크톱 배치)
#  end      영상 길이(초). fps 30.
#  beats    박자 표 파일(대본 기준 상대 경로). 시각은 숫자(초) 또는 "b16", "b16+0.2" 처럼 박자 번호로 쓴다.
#  shot     스크린샷 층에 올릴 그림 파일
#  cards    {이름: 카드}. 카드 = {"preset", "over"(값 덮어쓰기), "plus":[{"over","box":[x0,y0,x1,y1]}]}
#           엔진으로 영상 한 장 크기 그대로 그린다. plus 는 같은 바탕에 다른 글자를 그린 판에서 box(비율) 부분만 가져와 붙임
#           (글자 크기가 다른 두 줄, 예: 제목 + 주소). {"export": "fit"|"crop", ...} 는 앱에서 실제로 저장한 PNG를 보여 줌.
#  events   [{"t": 시각, "op": ...}] 시각 = 화면이 바뀌는 순간(누름 표시는 그보다 몇 프레임 먼저 나타남).
#   card    {"tag"}                       카드 한 장을 화면 가득
#   ui      {"js"?, "scroll"?}            앱 화면으로 (js: 보이기 전에 해 둘 준비)
#   tap     {"el", "ring"?:true, "seed"?, "js"?}   누름 표시 + 진짜 마우스 클릭 (js 가 있으면 클릭 대신 js)
#   scroll  {"to": el|숫자, "at": 패널 위에서 px, "dur"}   패널 스크롤, t 에 끝남
#   type    {"k", "text", "per"}          글자 칸을 눌러 비우고 한 음절씩 입력 (t 에 첫 글자)
#   drag    {"what": "text"|"shot", "to":[x%,y%], "dur"}   캔버스에서 글자/스크린샷을 끌어 옮김 (t 에 끝남)
#   file    {"el"}                        파일 칸을 눌러 shot 그림을 고름
#   export  {"hold"}                      PNG↓ 누름. "EXPORTING…" 표시를 hold 초 보여 주고 저장 파일을 받아 둠
#   hold    {}                            아무것도 안 함 (구간 표시용)
# el: "tile:<프리셋 이름>" "fmt:<비율>" "head:<g-id>" "row:<키>" "seg:<키>:<값>" "vtile:<번호>" 또는 CSS 선택자
import sys, os, json, shutil, subprocess, re, base64, io
from PIL import Image, ImageDraw, ImageFilter
from playwright.sync_api import sync_playwright
import tl

args = sys.argv[1:]
sbp, out = args[0], args[1]
opt = {a: args[i + 1] if i + 1 < len(args) and not args[i + 1].startswith('--') else True for i, a in enumerate(args) if a.startswith('--')}
if opt.get('--url'): tl.URL = opt['--url']
sb = json.load(open(sbp)); base = os.path.dirname(os.path.abspath(sbp))
if opt.get('--to'): sb['end'] = min(sb['end'], float(opt['--to']))
FPS = 30; FW, FH = (1080, 1920) if sb['layout'] == 'v' else (1920, 1080)
beats = [b['t'] for b in json.load(open(os.path.join(base, sb['beats'])))]
work = out + '.work'; shutil.rmtree(work, ignore_errors=True); os.makedirs(work + '/f'); os.makedirs(work + '/c')
ease = lambda t: t * t * (3 - 2 * t)


def T(v):
    if isinstance(v, (int, float)): return float(v)
    m = re.fullmatch(r'b(\d+)([+-][\d.]+)?', v)
    return beats[int(m.group(1))] + (float(m.group(2)) if m.group(2) else 0.0)


def F(v): return round(T(v) * FPS)


EL = """s => { const c = s.indexOf(':'), k = c > 0 ? s.slice(0, c) : '', a = s.slice(c + 1), b = a.split(':')[1];
  if(k === 'tile') return __tile(a); if(k === 'fmt') return __fmt(a); if(k === 'head') return __head(a).closest('.hsw');
  if(k === 'row') return __inp(a); if(k === 'seg') return __row(a.split(':')[0]).querySelector(`[data-v="${b}"]`);
  if(k === 'vtile') return document.querySelectorAll('#varGrid .vtile')[+a];
  return document.querySelector(s); }"""
CENTER = "s => { const el = (" + EL + ")(s); const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }"

log = []; busy_frames = []
with sync_playwright() as pw:
    b, pg = tl.open_page(pw, sb['layout'])
    cardpg = b.new_page(); cardpg.goto(tl.URL); cardpg.wait_for_timeout(1500); cardpg.evaluate(tl.HELPERS)
    shot = os.path.join(base, sb['shot']) if sb.get('shot') else None
    n = [0]; last = [None]; toast = [None]; exported = [None]

    def put(path):
        dst = f'{work}/f/{n[0]:05d}.png'
        os.link(path, dst); n[0] += 1

    def keep_toast():
        # 앱의 알림은 실제 2.6초 뒤 사라진다. 녹화는 실제 시간과 영상 시간이 달라서, 영상 시간으로 2.6초를 맞춘다.
        if toast[0] is None:
            if pg.evaluate("()=>{const t=document.getElementById('toast');return !t.hidden && t.classList.contains('on')}"):
                toast[0] = n[0]
        if toast[0] is not None:
            on = n[0] - toast[0] < round(2.6 * FPS)
            pg.evaluate("on=>{const t=document.getElementById('toast'); t.hidden=!on; t.classList.toggle('on',on)}", on)
            if not on: toast[0] = None

    def snap(wait=True):
        if wait: tl.settle(pg)
        keep_toast()
        p = f'{work}/c/live{n[0]:05d}.png'; pg.screenshot(path=p); last[0] = p
        bz = pg.evaluate("()=>{const b=document.getElementById('busy');return [getComputedStyle(b).opacity, b.textContent]}")
        if bz[0] != '0': busy_frames.append((n[0], bz[1]))   # 확인용: 'RENDERING…' 같은 표시가 찍힌 프레임
        return p

    def frame(k=1, wait=True):
        p = snap(wait)
        for _ in range(k): put(p)

    def hold_until(f):
        if n[0] > f: log.append(f'  ! late by {n[0] - f} frames at frame {f}')
        while n[0] < f: put(last[0])

    def ring(x, y, o, s=1): pg.evaluate("([x,y,o,s])=>__ring(x,y,o,s)", [x, y, o, s])

    def center(el): return pg.evaluate(CENTER, el)

    # ---- 카드 미리 그리기
    def render_card(tag, c):
        p = f'{work}/c/card_{tag}.png'
        if 'export' in c:
            im = Image.open(exported[0]).convert('RGB')
            bg = Image.new('RGB', (FW, FH), tuple(c.get('bg', [38, 38, 38])))
            if c['export'] == 'fit':
                m = c.get('margin', 0.08); s = min(FW * (1 - 2 * m) / im.width, FH * (1 - 2 * m) / im.height)
                im2 = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
                x, y = (FW - im2.width) // 2, (FH - im2.height) // 2
                sh = Image.new('L', (FW, FH), 0); ImageDraw.Draw(sh).rectangle((x, y + 12, x + im2.width, y + im2.height + 12), fill=150)
                bg.paste((0, 0, 0), (0, 0), sh.filter(ImageFilter.GaussianBlur(28))); bg.paste(im2, (x, y))
            else:  # crop: 저장 파일의 실제 픽셀을 그대로(100%) 잘라 보여 줌
                cx, cy = c['center']; cx, cy = round(cx * im.width), round(cy * im.height)
                bg = im.crop((cx - FW // 2, cy - FH // 2, cx - FW // 2 + FW, cy - FH // 2 + FH))
            bg.save(p); return p
        if 'live' in c:   # 녹화가 끝난 앱의 지금 상태(영상에서 만든 모양) 그대로, 값 몇 개만 바꿔 영상 크기로 그림
            def grab(o):
                o = dict(o)
                for k, gid in (('shotOn', 'g-shot'), ('textOn', 'g-text')):   # 섹션 머리 스위치는 줄이 없어서 따로
                    if k in o: pg.evaluate("([g,v])=>{const i=__head(g); if(i.checked!==v) i.click()}", [gid, o.pop(k)])
                pg.evaluate("o=>{for(const [k,v] of Object.entries(o)) __set(k,v)}", {**o, 'width': FW, 'height': FH})
                pg.evaluate("t=>document.fonts.load('600 40px \"IBM Plex Mono\"', t).then(()=>document.fonts.load('800 40px \"Pretendard Variable\"', t))", o.get('text', ''))
                pg.wait_for_timeout(300); tl.settle(pg); pg.wait_for_timeout(300); tl.settle(pg)
                return Image.open(io.BytesIO(base64.b64decode(pg.evaluate("()=>document.getElementById('view').toDataURL('image/png')").split(',')[1]))).convert('RGB')
            im = grab(c['live'])
            for pl in c.get('plus', []):
                im2 = grab({**c['live'], **pl['over']})
                x0, y0, x1, y1 = pl['box']; box = (round(x0 * FW), round(y0 * FH), round(x1 * FW), round(y1 * FH))
                im.paste(im2.crop(box), box[:2])
            im.save(p); return p
        open(p, 'wb').write(tl.card(cardpg, c.get('preset'), c.get('over', {}), FW, FH, shot if c.get('over', {}).get('shotOn') else None))
        if c.get('plus'):
            im = Image.open(p).convert('RGB')
            for pl in c['plus']:
                o = dict(c.get('over', {})); o.update(pl['over'])
                im2 = Image.open(io.BytesIO(tl.card(cardpg, c.get('preset'), o, FW, FH))).convert('RGB')
                x0, y0, x1, y1 = pl['box']; box = (round(x0 * FW), round(y0 * FH), round(x1 * FW), round(y1 * FH))
                im.paste(im2.crop(box), box[:2])
            im.save(p)
        return p

    cards = {}
    for tag, c in sb['cards'].items():
        if 'export' not in c and 'live' not in c: cards[tag] = render_card(tag, c)

    pg.evaluate("()=>{}")
    evs = [e for e in sorted(sb['events'], key=lambda e: T(e['t'])) if T(e['t']) < sb['end']]
    for e in evs:
        op = e['op']; f = F(e['t']); log.append(f"{T(e['t']):7.3f}s f{f:4d} {e['t']!s:>8} {op} {e.get('el', e.get('tag', e.get('to', '')))}")
        if op == 'card':
            if e['tag'] not in cards: cards[e['tag']] = render_card(e['tag'], sb['cards'][e['tag']])
            hold_until(f); last[0] = cards[e['tag']]; put(last[0])
        elif op == 'ui':
            if e.get('js'): pg.evaluate(e['js']); tl.settle(pg); pg.wait_for_timeout(400)
            if 'scroll' in e: pg.evaluate("v=>{document.getElementById('panel').scrollTop=v}", e['scroll'])
            pg.wait_for_timeout(300)
            hold_until(f); frame()
        elif op == 'tap':
            pre = 4 if e.get('ring', True) else 0
            hold_until(f - pre)
            x, y = center(e['el'])
            if pre:
                ring(x, y, 1, 1.3); frame(2); ring(x, y, 1, 1.0); frame(2)
            if 'seed' in e: pg.evaluate("n=>__seedRandom(n)", e['seed'])
            if e.get('js'): pg.evaluate(e['js'])
            else: pg.mouse.click(x, y)
            pg.wait_for_timeout(e.get('wait', 60))
            if pre:
                ring(x, y, .6, .9); frame(2); ring(x, y, 0); snap()
            else: frame()
        elif op == 'scroll':
            N = max(1, round(e.get('dur', 0.4) * FPS)); hold_until(f - N)
            a = pg.evaluate("()=>document.getElementById('panel').scrollTop")
            if isinstance(e['to'], (int, float)): z = e['to']
            else: z = pg.evaluate("([s,at])=>{const el=(" + EL + ")(s),p=document.getElementById('panel');return p.scrollTop+el.getBoundingClientRect().top-p.getBoundingClientRect().top-at}", [e['to'], e.get('at', 0)])
            z = max(0, min(z, pg.evaluate("()=>{const p=document.getElementById('panel');return p.scrollHeight-p.clientHeight}")))
            for i in range(1, N + 1):
                pg.evaluate("v=>{document.getElementById('panel').scrollTop=v}", a + (z - a) * ease(i / N)); frame()
        elif op == 'type':
            hold_until(f - 4)
            x, y = center('row:' + e['k'])
            ring(x, y, 1, 1.3); frame(2); ring(x, y, 1, 1.0); pg.mouse.click(x, y); frame(2); ring(x, y, 0); snap()
            txt = e['text']
            pg.evaluate("t=>document.fonts.load('800 40px \"Pretendard Variable\"', t)", txt)
            for i in range(0, len(txt) + 1):
                pg.evaluate("v=>{const i=__inp('" + e['k'] + "'); i.value=v; i.dispatchEvent(new Event('input',{bubbles:true}))}", txt[:i])
                frame(e.get('per', 3))
        elif op == 'drag':
            N = max(2, round(e.get('dur', 0.5) * FPS)); hold_until(f - N - 3)
            kx, ky = ('textX', 'textY') if e['what'] == 'text' else ('shotX', 'shotY')
            pos = lambda: pg.evaluate("""([kx,ky])=>{const v=document.getElementById('view'),r=v.getBoundingClientRect();
                return [r.left+v.clientLeft+(+__inp(kx).value)/100*v.clientWidth, r.top+v.clientTop+(+__inp(ky).value)/100*v.clientHeight, v.clientWidth, v.clientHeight]}""", [kx, ky])
            x0, y0, vw, vh = pos(); grab = e.get('grab', [0, 0])
            x0 += grab[0] * vw / 100; y0 += grab[1] * vh / 100
            x1 = x0 + (e['to'][0] - float(pg.evaluate(f"()=>__inp('{kx}').value"))) / 100 * vw
            y1 = y0 + (e['to'][1] - float(pg.evaluate(f"()=>__inp('{ky}').value"))) / 100 * vh
            pg.mouse.move(x0, y0); ring(x0, y0, 1, 1.3); frame(2); pg.mouse.down(); ring(x0, y0, 1, 1.0); frame(1)
            for i in range(1, N + 1):
                x, y = x0 + (x1 - x0) * ease(i / N), y0 + (y1 - y0) * ease(i / N)
                pg.mouse.move(x, y); ring(x, y, 1, 1.0); frame()
            pg.mouse.up(); ring(x1, y1, .6, .9); frame(2); ring(x1, y1, 0)
            pg.mouse.move(5, 5); snap()
        elif op == 'file':
            hold_until(f - 4); x, y = center(e['el'])
            ring(x, y, 1, 1.3); frame(2); ring(x, y, 1, 1.0); frame(2)
            with pg.expect_file_chooser() as fc: pg.mouse.click(x, y)
            fc.value.set_files(shot)
            pg.wait_for_function("document.getElementById('clearShot').hidden===false", timeout=20000)
            ring(x, y, .6, .9); frame(2); ring(x, y, 0); snap()
        elif op == 'export':
            hold_until(f - 4); x, y = center('#export')
            ring(x, y, 1, 1.3); frame(2); ring(x, y, 1, 1.0); frame(2)
            with pg.expect_download(timeout=300000) as dl:
                pg.mouse.click(x, y); pg.wait_for_function("document.getElementById('busy').classList.contains('on')")
                ring(x, y, .6, .9); frame(2, wait=False); ring(x, y, 0)
                p = snap(wait=False)
                for _ in range(max(1, round(e.get('hold', 0.6) * FPS)) - 2): put(p)
            exported[0] = f'{work}/c/export.png'; dl.value.save_as(exported[0])
            log.append('  export ' + str(Image.open(exported[0]).size))
            frame()
        elif op == 'hold':
            hold_until(f)
        else:
            raise SystemExit('unknown op ' + op)
    hold_until(round(sb['end'] * FPS))
    b.close()
total = n[0]
for p in sorted(os.listdir(work + '/f'))[round(sb['end'] * FPS):]: os.remove(f'{work}/f/{p}')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{work}/f/%05d.png',
                '-frames:v', str(round(sb['end'] * FPS)),
                '-vf', f'scale={FW}:{FH}:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'slow',
                '-r', str(FPS), '-movflags', '+faststart', '-an', out], check=True)
log.append('busy label visible at frames: ' + (', '.join(f'{f}({f / FPS:.2f}s {t})' for f, t in busy_frames) or 'none'))
open(out + '.log', 'w').write('\n'.join(log))
if not opt.get('--keep'): shutil.rmtree(work)
print('\n'.join(log)); print(f'frames {total} -> {out}')
