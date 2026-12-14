# 값을 고를 때 쓰는 미리 보기 도구. 결과는 PNG 여러 장 + 한눈에 보는 모음 그림(sheet.png 등).
#
#  python3 explore.py cards 목록.json 출력폴더
#     목록.json = [{"name":"t1","preset":"popGlitch","over":{...},"w":1080,"h":1920,"shot":"assets/demo-app-screenshot.png"?}, ...]
#     각 카드를 엔진으로 그려 출력폴더/이름.png, 출력폴더/sheet.png
#  python3 explore.py variations v|h 모드 시드,시드,...  [출력폴더]
#     색 번짐 + A4 포스터 상태에서 변주 시트를 열고, 시드마다 모드(seed|colors|nudge|shake)를 눌러 9칸을 찍는다
#  python3 explore.py adopt 모드:시드:칸,모드:시드:칸,...  [출력폴더]
#     그 칸을 가져온 뒤 "새 앱 출시"(흰색, 세로 13%) + 스크린샷(세로 60%)을 얹은 최종 포스터를 그려 비교
import sys, os, json, base64
from PIL import Image
from playwright.sync_api import sync_playwright
import tl

HERE = os.path.dirname(os.path.abspath(__file__))
SHOT = os.path.join(HERE, 'assets', 'demo-app-screenshot.png')


def strip(files, out, h=520):
    ims = [Image.open(f).convert('RGB') for f in files]
    ims = [i.resize((round(i.width * h / i.height), h)) for i in ims]
    c = Image.new('RGB', (sum(i.width + 10 for i in ims), h), (90, 90, 90)); x = 0
    for i in ims: c.paste(i, (x, 0)); x += i.width + 10
    c.save(out); print(out)


def setup(pg):   # 영상에서 변주 직전 상태: 색 번짐 프리셋 + A4·A3 포스터
    pg.evaluate("()=>{__tile('색 번짐').click(); __fmt('A4·A3').click();}"); tl.settle(pg)
    pg.evaluate("()=>document.getElementById('varBtn').click()"); pg.wait_for_timeout(400)


def roll(pg, mode, seed):
    pg.evaluate("n=>__seedRandom(n)", int(seed))
    pg.evaluate("m=>document.querySelector(`#varMode [data-v=${m}]`).click()", mode)
    pg.wait_for_function("document.querySelectorAll('#varGrid .vtile.ready').length===9"); pg.wait_for_timeout(200)


cmd = sys.argv[1]
with sync_playwright() as pw:
    if cmd == 'cards':
        spec = json.load(open(sys.argv[2])); out = sys.argv[3]; os.makedirs(out, exist_ok=True)
        b, pg = tl.open_page(pw, 'h'); files = []
        for c in spec:
            p = f"{out}/{c['name']}.png"; files.append(p)
            open(p, 'wb').write(tl.card(pg, c.get('preset'), c.get('over', {}), c['w'], c['h'], c.get('shot')))
        b.close(); strip(files, f'{out}/sheet.png')
    elif cmd == 'variations':
        kind, mode, seeds = sys.argv[2], sys.argv[3], sys.argv[4].split(',')
        out = sys.argv[5] if len(sys.argv) > 5 else '.'; os.makedirs(out, exist_ok=True)
        b, pg = tl.open_page(pw, kind); setup(pg); files = []
        for s in seeds:
            roll(pg, mode, s); p = f'{out}/var_{kind}_{mode}_{s}.png'; pg.locator('#varGrid').screenshot(path=p); files.append(p)
        b.close(); strip(files, f'{out}/var_{kind}_{mode}.png')
    elif cmd == 'adopt':
        cands = [x.split(':') for x in sys.argv[2].split(',')]
        out = sys.argv[3] if len(sys.argv) > 3 else '.'; os.makedirs(out, exist_ok=True)
        b, pg = tl.open_page(pw, 'v'); files = []
        for mode, seed, idx in cands:
            pg.reload(); pg.wait_for_timeout(1500); pg.evaluate(tl.HELPERS); setup(pg); roll(pg, mode, seed)
            pg.evaluate("i=>document.querySelectorAll('#varGrid .vtile')[i].click()", int(idx))
            pg.evaluate("t=>document.fonts.load('800 40px \"Pretendard Variable\"', t)", '새 앱 출시')
            pg.evaluate("()=>{__head('g-text').click(); __set('text','새 앱 출시'); __set('textColor','#ffffff'); __set('textY',13);}")
            pg.set_input_files('#shotFile', SHOT)
            pg.wait_for_function("document.getElementById('clearShot').hidden===false"); pg.evaluate("()=>__set('shotY',60)")
            pg.wait_for_timeout(500); tl.settle(pg)
            d = pg.evaluate("()=>document.getElementById('view').toDataURL()")
            p = f'{out}/adopt_{mode}_{seed}_{idx}.png'; open(p, 'wb').write(base64.b64decode(d.split(',')[1])); files.append(p)
        b.close(); strip(files, f'{out}/adopt_sheet.png', 600)
    else:
        raise SystemExit(__doc__ or 'cards | variations | adopt')
