# 2026-12-15 네 번째 영상(motion.py로 그림): 앱의 원래 텍스처(골유리, 빛 곡선, 색 번짐, 그레인 그라디언트, 망점, 팝 글리치, 프린트 그런지)가
# 판마다 주인공이 되는 대본. 세 번째 영상(motion_boards.py)의 박자 지도, 매치 컷, 둘씩 그리기, 끝 카드와 이음매는 그대로 쓴다.
# 사용법 (tools/story-video 에서):
#   python3 motion_boards4.py v storyboards/2026-12-15-texture-vertical.json                 세로(릴스, 아래 35% 비움)
#   python3 motion_boards4.py v storyboards/2026-12-15-texture-vertical-opening-b.json '{"opening":"B"}'
#   python3 motion_boards4.py s storyboards/2026-12-15-texture-vertical-story.json            세로(스토리·일반, 포스터 크게 가운데)
#   python3 motion_boards4.py h storyboards/2026-12-15-texture-horizontal.json               가로
# 세 번째 인자(JSON)는 시험용으로 대본 맨 위 값을 덮어쓴다({"on":1}, {"opening":"B"}, {"looks":{...}} 등).
# 지킬 것: 한 점에서 뻗는 살(햇살 무늬)은 어떤 색으로도 쓰지 않는다(욱일기로 읽힘). 흰 바탕이나 크림 바탕 가운데 주황·빨강 원 하나만
# 있는 프레임도 만들지 않는다(글자가 오기 전 원만 있는 순간 포함).
import json, sys
lay, out = sys.argv[1], sys.argv[2]
X = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
A = '../assets/'
F = 1 / 30
def b(x, off=0): return f'b{x:g}' + (f'{off:+.4f}' if off else '')

# figWander 0 + the resolved place, so the figure stands still while other values move
PRISM = {'figX': 57.927, 'figY': 30.292, 'figSize': 64.685}
GLASS0 = {'fgRefract': 0, 'fgShade': 0, 'fgFrost': 0, 'fgDispersion': 0}       # glass on but invisible (same picture as no glass)
GLASS1 = {'fgRefract': 150, 'fgShade': 0.4, 'fgFrost': 14, 'fgDispersion': 0.5}  # the look's own glass
NOCT_BODY = 'Side A & B   LP\n새벽 두 시의 녹음'   # the look's "33⅓" has no ⅓ in the editorial face (falls back), so the video says LP

looks = {
  'dot':     {'preset': 'bigDots', 'w': 1080, 'h': 1350, 'over': {'textOn': False, 'figKind': 'disc', 'figWander': 0, 'figX': 48.16, 'figY': 54.912, 'figSize': 2}},
  'gig':     {'preset': 'overprint', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, 'figX': 84.66, 'figY': 67.786, 'figSize': 96.765}},
  'prism':   {'preset': 'prismFlute', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, **PRISM}},
  'noct':    {'preset': 'nocturneArc', 'w': 1080, 'h': 1350, 'over': {'textBody': NOCT_BODY}},
  'glitch':  {'preset': 'glitchStripes', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, 'figX': 50.051, 'figY': 77.384, 'figSize': 19.916, 'figAngle': -4.122}},
  'lens':    {'preset': 'lensLetters', 'w': 1080, 'h': 1350, 'over': {}},
  'xerox':   {'preset': 'xeroxRiot', 'w': 1080, 'h': 1350, 'over': {}},
  'bot':     {'preset': 'botanicalPass', 'w': 1080, 'h': 1350, 'over': {}},
  'botTicket': {'like': 'bot', 'w': 600, 'h': 1500},
  'botBook':   {'like': 'bot', 'w': 600, 'h': 1800},
  'botBanner': {'like': 'bot', 'w': 1500, 'h': 500},
  'botSquare': {'like': 'bot', 'w': 1080, 'h': 1080},
  'speed':   {'preset': 'speedBars', 'w': 1080, 'h': 1350, 'over': {}},
  'end':     {'preset': 'bigDots', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, 'figX': 48.16, 'figY': 54.912, 'figSize': 184.293, 'figAngle': -94.643}},
}
looks.update(X.get('looks', {}))

shots = [
  {'t': 0, 'name': '망점 하나', 'look': 'dot', 'keys': [
     {'t': 0, 'set': {'figSize': 2, 'figX': 48.16, 'figY': 54.912}},
     {'t': b(0, -F), 'set': {'figSize': 96.765, 'figX': 84.66, 'figY': 67.786}, 'ease': 'in'}]},
  {'t': 'b0', 'name': '공연 포스터: 파란 판', 'look': 'gig', 'keys': [
     {'t': 'b0', 'set': {'textOn': False, 'misreg': 4}},
     {'t': 'o1.324', 'set': {'textOn': True, 'misreg': 70}, 'mark': '분홍 판(제목)이 찍히며 파란 판이 밀림'},
     {'t': 'b2', 'set': {'misreg': 4}, 'mark': '판이 맞음'},
     {'t': 'o2.566', 'set': {'figX': 84.66, 'figY': 67.786, 'figSize': 96.765}},
     {'t': b(4, -F), 'set': PRISM, 'ease': 'inout'}]},
  {'t': 'b4', 'name': '전시 포스터: 원 위로 골유리', 'look': 'prism', 'keys': [
     {'t': 'b4', 'set': {'textOn': False, **GLASS0}},
     {'t': 'o3.791', 'set': {'fgRefract': 30, 'fgShade': 0.12, 'fgFrost': 3, 'fgDispersion': 0.1}, 'mark': '유리 판이 내려앉음'},
     {'t': 'o4.441', 'set': GLASS1, 'ease': 'out'},
     {'t': 'o4.441+0.0001', 'set': {'textOn': True}, 'mark': '글자 판'},
     {'t': 'o5.375', 'set': {'fgWidth': 34}},
     {'t': b(8, -F), 'set': {'fgWidth': 90}, 'ease': 'in'}]},
  {'t': 'b8', 'name': '음반 표지: 빛 곡선이 열림', 'look': 'noct', 'keys': [
     {'t': 'b8', 'set': {'textOn': False, 'streakCurve': 0, 'streakWidth': 10}},
     {'t': 'o6.879', 'set': {'streakCurve': 0.9, 'streakWidth': 34}, 'ease': 'out'},
     {'t': 'o6.879+0.0001', 'set': {'textOn': True}, 'mark': '글자 판'},
     {'t': 'o7.477', 'set': {'streakWidth': 60, 'streakHue': 0.6}, 'mark': '빛이 확 번짐'},
     {'t': b(12, -F), 'set': {'streakWidth': 40, 'streakHue': 0.8}, 'ease': 'out'}]},
  {'t': 'b12', 'name': '쇼케이스 포스터: 줄 속 글리치', 'look': 'glitch', 'keys': [
     {'t': 'b12', 'set': {'textOn': False, 'figY': 50, 'figSize': 100, 'misreg': 40}},
     {'t': 'o8.673', 'set': {'misreg': 6}, 'mark': '글리치 망점이 판에 맞음'},
     {'t': 'o9.300', 'set': {'textOn': True, 'figY': 77.384, 'figSize': 19.916}, 'mark': '줄이 아래로 모이고 글자 판'},
     {'t': 'o9.625', 'set': {'seed': 31, 'misreg': 30}, 'mark': '글리치 1'},
     {'t': 'o9.961', 'set': {'seed': 44, 'misreg': 6}, 'mark': '글리치 2'},
     {'t': 'o10.246', 'set': {'seed': 57, 'misreg': 30}, 'mark': '글리치 3'}]},
  {'t': 'o10.553', 'name': '페스티벌 포스터: 색 번짐이 글자 속으로', 'look': 'lens', 'keys': [
     {'t': 'o10.553', 'set': {'textOn': False, 'glowSize': 60}},
     {'t': 'o11.773', 'set': {'glowSize': 110}, 'ease': 'out'},
     {'t': 'o11.773+0.0001', 'set': {'textOn': True}, 'mark': '글자가 창이 됨'},
     {'t': b(20, -F), 'set': {'glowSize': 85}, 'ease': 'inout'}]},
  {'t': 'b20', 'name': '공연 포스터: 복사기 그런지', 'look': 'xerox', 'keys': [
     {'t': 'b20', 'set': {'textOn': False, 'seed': 12}},
     {'t': 'o13.560', 'set': {'textOn': True}, 'mark': '검정 판이 떨어지며 제목이 뚫림'},
     {'t': 'o13.874', 'set': {'seed': 11}, 'mark': '복사 1 ("I\'m so in love")'},
     {'t': 'o14.164', 'set': {'seed': 30}, 'mark': '복사 2'},
     {'t': 'o14.750', 'set': {'seed': 47}, 'mark': '복사 3'}]},
  {'t': 'b24', 'name': '초대권: 아치 속 그레인 그라디언트', 'look': 'bot', 'keys': [
     {'t': 'b24', 'set': {'textOn': False, 'blobScale': 60}},
     {'t': 'o16.556', 'set': {'textOn': True}, 'mark': '글자 판'},
     {'t': 'o17.757', 'set': {'blobScale': 110}, 'ease': 'inout'}]},
  {'t': 'o17.757', 'name': '판형 1: 입장권 2:5', 'look': 'botTicket', 'keys': [{'t': 'o17.757', 'set': {'blobScale': 110}}]},
  {'t': 'o18.344', 'name': '판형 2: 책갈피 1:3', 'look': 'botBook', 'keys': [{'t': 'o18.344', 'set': {'blobScale': 110}}]},
  {'t': 'o18.947', 'name': '판형 3: 배너 3:1 ("Whatever")', 'look': 'botBanner', 'keys': [{'t': 'o18.947', 'set': {'blobScale': 110}}]},
  {'t': 'o19.540', 'name': '판형 4: 정사각 1:1', 'look': 'botSquare', 'keys': [{'t': 'o19.540', 'set': {'blobScale': 110}}]},
]
# build: flip through the stack, one new print per accent, each with a new seed or new inks
build = [('o20.138', 'speed', {'seed': 21, 'figWander': 0.9}),
         ('o20.730', 'prism', {'srcBg': '#0f5c46', 'srcC1': '#e2a93a', 'srcC3': '#0a3a2c', 'seed': 4}),
         ('o21.357', 'noct', {'streakHue': 0.15, 'seed': 3, 'streakCurve': 0.6}),
         ('o21.943', 'glitch', {'seed': 9, 'srcBg': '#ff48b0', 'srcC1': '#1d2a8a'}),
         ('o22.547', 'xerox', {'seed': 77}),
         ('o23.133', 'lens', {'srcC1': '#2f5bff', 'srcC2': '#21c4a8', 'srcC3': '#e04ad8', 'glowY': 55}),
         ('o23.429', 'bot', {'seed': 9, 'srcBg': '#3f7fd0', 'srcC1': '#14285a', 'srcC3': '#9fc4f0', 'blobScale': 95}),
         ('o24.340', 'gig', {'seed': 15, 'figWander': 0.9})]
for t, lk, ov in build:
    shots.append({'t': t, 'name': f'넘기기: {lk}', 'look': lk, 'keys': [{'t': t, 'set': ov}]})
END = [{'t': 'b40', 'set': {'textOn': False}},
    {'t': 'o25.542', 'set': {'textOn': True}, 'mark': '글자 판'},
    {'t': 'b46', 'set': {'figSize': 184.293}},
    {'t': 29.167, 'set': {'figSize': 4}, 'ease': 'in'},
    {'t': 'o29.147', 'set': {'textOn': False}, 'mark': '글자 판이 걷힘'},
    {'t': 29.2, 'set': {'figKind': 'disc', 'figSize': 2, 'figAngle': 0}}]
if X.get('opening') == 'B':
    shots[0] = {'t': 0, 'name': '끝 카드(처음)', 'look': 'end', 'keys': [
        {'t': 0, 'set': {'textOn': True, 'figSize': 184.293}},
        {'t': 0.2, 'set': {'textOn': False}, 'mark': '글자 판이 걷힘'},
        {'t': b(0, -F), 'set': {'figSize': 4}, 'ease': 'in'}]}
    END = END[:2]
shots.append({'t': 'b40', 'name': '끝 카드', 'look': 'end', 'keys': END})

STAGE = {'v': [127, 279, 953, 1238], 's': [80, 280, 1000, 1525], 'h': [80, 24, 1840, 1056]}[lay]
sb = {'size': [1920, 1080] if lay == 'h' else [1080, 1920], 'end': 29.333, 'beats': A + 'lets-stay-together-beats.json',
      'accents': A + 'lets-stay-together-accents.json', 'on': 2, 'weave': 0, 'crf': 17,
      'ground': X.get('groundCol', '#2e2a26'), 'stage': STAGE, 'looks': looks, 'shots': shots}
if lay == 'v':   # Reels (formats.js SAFE_ZONES 'reels')
    sb['zones'] = [{'x': 0, 'y': 0, 'w': 1, 'h': .14, 'label': 'top bar'}, {'x': 0, 'y': .65, 'w': 1, 'h': .35, 'label': 'caption'},
                   {'x': 0, 'y': .14, 'w': .06, 'h': .51}, {'x': .94, 'y': .14, 'w': .06, 'h': .51}, {'x': .89, 'y': .40, 'w': .11, 'h': .25, 'label': 'buttons'}]
if lay == 's':   # Stories (formats.js SAFE_ZONES 'igStory': 14% top, 20% bottom, 6% sides)
    sb['zones'] = [{'x': 0, 'y': 0, 'w': 1, 'h': .14, 'label': 'name, close'}, {'x': 0, 'y': .80, 'w': 1, 'h': .20, 'label': 'reply'},
                   {'x': 0, 'y': .14, 'w': .06, 'h': .66}, {'x': .94, 'y': .14, 'w': .06, 'h': .66}]
for k, v in X.items():
    if k != 'looks': sb[k] = v
json.dump(sb, open(out, 'w'), indent=1, ensure_ascii=False)
