# 사용법: python3 still.py out.png 프리셋 '{"textOn":true,"text":"TEX\nTURE\nLAB","textSize":34}' [너비 높이] [--shot 그림.png]
# 지금 앱의 엔진으로 그림 한 장만 그려 본다(값을 고를 때 눈으로 보기용). 기본 크기 1080x1920.
# 프리셋 이름: printGrunge grainGradient popGlitch cleanCmyk newsprint fractalGlass lightStreaks colorGlow (src/state/params.js)
import sys, json
from playwright.sync_api import sync_playwright
import tl

a = [x for x in sys.argv[1:] if x != '--shot']
shot = sys.argv[sys.argv.index('--shot') + 1] if '--shot' in sys.argv else None
if shot: a.remove(shot)
out, preset = a[0], a[1]
over = json.loads(a[2]) if len(a) > 2 else {}
w, h = (int(a[3]), int(a[4])) if len(a) > 4 else (1080, 1920)
with sync_playwright() as pw:
    b, pg = tl.open_page(pw, 'h')
    open(out, 'wb').write(tl.card(pg, preset, over, w, h, shot)); b.close()
