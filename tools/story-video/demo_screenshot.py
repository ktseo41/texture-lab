# 사용법: python3 demo_screenshot.py   -> assets/demo-app-screenshot.html 을 390x844 CSS, 3배(1170x2532)로 찍어 같은 폴더에 PNG로 저장
# 스크린샷 장면에 쓰는 가짜 습관 기록 앱 화면. 실제 상표·개인 정보 없음. 글꼴은 Pretendard(인터넷에서 받음).
import os
from playwright.sync_api import sync_playwright

here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets')
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=3)
    pg.goto('file://' + os.path.join(here, 'demo-app-screenshot.html'))
    pg.wait_for_function("document.fonts.status==='loaded'"); pg.wait_for_timeout(800)
    pg.screenshot(path=os.path.join(here, 'demo-app-screenshot.png')); b.close()
