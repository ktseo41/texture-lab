# 2026-12-15 세 번째 영상(motion.py)의 대본 세 개를 만든다. 대본 JSON을 손으로 고쳐도 되지만, 세 벌이 같은 장면을 나눠 쓰므로 여기서 고치고 다시 뽑는 편이 쉽다.
# 사용법 (tools/story-video 에서):
#   python3 motion_boards.py v storyboards/2026-12-15-motion-vertical.json
#   python3 motion_boards.py h storyboards/2026-12-15-motion-horizontal.json
#   python3 motion_boards.py v storyboards/2026-12-15-motion-vertical-opening-b.json '{"opening":"B"}'
# 세 번째 인자(JSON)는 시험용으로 대본 맨 위 값을 덮어쓴다: {"on":1} 한 장씩 그리기, {"weave":1} 게이트 흔들림 1px,
# {"opening":"B"} 끝 카드로 시작하는 판, {"groundCol":"#17120e"} 바탕색, {"unroll":"flat"|"zoom"} 동심원이 줄무늬로 넘어가는 방식.
# 햇살 무늬(한 점에서 뻗는 살)는 쓰지 않는다. 가운데 원과 함께 욱일기로 읽혀 한국 시청자에게 불쾌하다(2026-12-15 소유자 지적).
# 시각: "b16" = 16번 박, "o9.625" = 9.625초에 가장 가까운 실제 onset(assets/lets-stay-together-accents.json), 숫자 = 초.
import json, sys
lay, out = sys.argv[1], sys.argv[2]
X = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
A = '../assets/'
F = 1 / 30
def b(x, off=0): return f'b{x:g}' + (f'{off:+.4f}' if off else '')

looks = {
  'dot':     {'preset': 'bigDots', 'w': 1080, 'h': 1350, 'over': {'textOn': False, 'figKind': 'disc', 'figWander': 0, 'figX': 48.16, 'figY': 54.912, 'figSize': 2}},
  'gig':     {'preset': 'overprint', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, 'figX': 84.66, 'figY': 67.786, 'figSize': 96.765}},
  'lecture': {'preset': 'bigDisc', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, 'figX': 62.726, 'figY': 41.78, 'figSize': 75.472}},
  'expo':    {'preset': 'bigDots', 'w': 1080, 'h': 1350, 'over': {'figKind': 'rings', 'figCount': 5, 'figColors': 2, 'figWander': 0,
               'figX': 55.884, 'figY': 35.462, 'figSize': 48.739, 'figAngle': 0, 'seed': 8, 'srcBg': '#ffffff', 'srcC1': '#5effff', 'srcC2': '#ff00ff',
               'cell': 9, 'dotMax': 1.38, 'sizeJitter': 0.1, 'roughness': 0.3, 'cOn': True, 'mOn': True, 'cInk': '#1f4fb0', 'cAng': 45, 'mInk': '#ff48b0', 'mAng': 15,
               'paper': '#efe6d2', 'grainAmt': 0.08, 'grainChroma': 0.04, 'textPlace': 'top', 'textLayout': 'band', 'textFont': 'condensed',
               'text': 'BUSAN 2027', 'textTop': 'Pacific Print Triennial', 'textTopR': 'May 14–June 20', 'textSub': 'Paper, Ink & Press', 'textBody': '',
               'textFoot': 'Harbor Hall 1–3', 'textFootR': 'Daily 10:00–19:00', 'textColor': '#1c1916', 'textAccentOn': True, 'textAccent': '#1f4fb0'}},
  'film':    {'preset': 'speedBars', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, 'figX': 53.626, 'figY': 34.186, 'figSize': 47.748, 'figAngle': -1.409}},
  'record':  {'preset': 'bigDisc', 'w': 1080, 'h': 1080, 'over': {'figKind': 'rings', 'figCount': 7, 'figColors': 2, 'figSize': 88, 'figX': 50, 'figY': 50, 'figWander': 0,
               'srcC1': '#ff6c2f', 'srcC2': '#1d1b1a', 'srcBg': '#f1e8d6', 'risoInk1': '#ff6c2f', 'risoInk2': '#1d1b1a',
               'textLayout': 'masthead', 'text': 'Half Past\nTen', 'textTop': 'Cedar Sound  CS–019', 'textTopR': 'Stereo', 'textSub': 'Marcus Bell & the Four Winds',
               'textBody': '', 'textFoot': 'Side A & B · 33⅓ rpm', 'textFootR': 'Recorded 1971', 'textColor': '#1d1b1a'}},
  'zine':    {'preset': 'risoSwiss', 'w': 1240, 'h': 1754, 'over': {'textLayout': 'masthead', 'text': '골목통신', 'textTop': '', 'textTopR': '',
               'textSub': 'Issue 07 · 2026 Winter', 'textFoot': '을지로와 망원동 사이', 'textBody': '인쇄소 기계 소리 채집기\n겨울 시장 국밥집 네 곳\n헌책방에서 건진 1984년 지도',
               'textFootR': 'Riso 2도 · 9,000원'}},
  'invite':  {'preset': 'bigDisc', 'w': 1000, 'h': 1400, 'over': {'figKind': 'disc', 'figColors': 2, 'figWander': 0, 'figX': 57.012, 'figY': 32.979, 'figSize': 58.965, 'figAngle': -1.549,
               'seed': 5, 'srcC1': '#ff48b0', 'srcC2': '#0078bf', 'risoInk1': '#ff48b0', 'risoInk2': '#0078bf', 'risoCount': 3, 'risoInk3': '#1d1b1a',
               'textLayout': 'swiss', 'textFont': 'grotesk', 'text': '민재와\n지우', 'textTop': '결혼식에 초대합니다', 'textTopR': '2027. 05. 15',
               'textSub': '오래 나란히 걷기로 했습니다', 'textBody': '2027년 5월 15일 토요일 오후 1시\n서촌 작은 마당집\n식사 후 오후 3시까지 함께합니다',
               'textFoot': '화환은 정중히 사양합니다', 'textFootR': '서울 종로구 옥인동', 'textColor': '#1d1b1a'}},
  'wallType':  {'preset': 'bigDots', 'w': 1080, 'h': 1920, 'over': {'textOn': False, 'text': 'SLOW\nPRINT', 'figY': 50, 'figSize': 150, 'figWander': 0}},
  'wallRings': {'preset': 'bigDisc', 'w': 1080, 'h': 1920, 'over': {'textOn': False, 'figKind': 'rings', 'figCount': 6, 'figColors': 2, 'srcC2': '#1d1b1a', 'risoInk2': '#1d1b1a'}},
  'wallBars':  {'preset': 'speedBars', 'w': 1080, 'h': 1920, 'over': {'textOn': False, 'figY': 50, 'figSize': 70, 'srcBg': '#f1e8d6'}},
  'wallDisc':  {'preset': 'overprint', 'w': 1080, 'h': 1920, 'over': {'textOn': False, 'figColors': 2, 'srcC2': '#ff48b0', 'figX': 50, 'figY': 52, 'figSize': 80}},
  'end':     {'preset': 'bigDots', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, 'figX': 48.16, 'figY': 54.912, 'figSize': 184.293, 'figAngle': -94.643}},
}
looks.update(X.get('looks', {}))

GIG_END = {'figX': 62.726, 'figY': 41.78, 'figSize': 75.472}
EXPO_CORE = {'figX': 55.884, 'figY': 35.462, 'figSize': 48.739}
# how the rings turn into the film poster's bars by the b12 cut. 'flat': the centre sinks far below the sheet while the rings
# grow at the same pitch, so the top arcs flatten into horizontal bands where the bars will be. 'zoom': the rings swell around
# their centre until the outer bands fill the sheet.
UNROLL = {'flat': {'figY': 444.4, 'figSize': 1073.3, 'figCount': 70, 'figX': 53.626},
          'zoom': {'figSize': 900, 'figCount': 22, 'figY': 34.186, 'figX': 53.626}}[X.get('unroll', 'flat')]
shots = [
  {'t': 0, 'name': '망점 하나', 'look': 'dot', 'keys': [
     {'t': 0, 'set': {'figSize': 2, 'figX': 48.16, 'figY': 54.912}},
     {'t': b(0, -F), 'set': {'figSize': 96.765, 'figX': 84.66, 'figY': 67.786}, 'ease': 'in'}]},
  {'t': 'b0', 'name': '공연 포스터: 파란 판', 'look': 'gig', 'keys': [
     {'t': 'b0', 'set': {'textOn': False, 'misreg': 4}},
     {'t': 'o1.324', 'set': {'textOn': True, 'misreg': 70}, 'mark': '분홍 판(제목)이 찍히며 파란 판이 밀림'},
     {'t': 'b2', 'set': {'misreg': 4}, 'mark': '판이 맞음'},
     {'t': 'o2.566', 'set': {'figX': 84.66, 'figY': 67.786, 'figSize': 96.765}},
     {'t': b(4, -F), 'set': GIG_END, 'ease': 'inout'}]},
  {'t': 'b4', 'name': '강연 포스터: 같은 자리 주황 원', 'look': 'lecture', 'keys': [
     {'t': 'b4', 'set': {'textOn': False, 'misreg': 60}},
     {'t': 'o3.791', 'set': {'textOn': True}, 'mark': '검정 판 어긋나게'},
     {'t': 'o4.441', 'set': {'misreg': 2.5}, 'mark': '판이 맞음'},
     {'t': 'o5.375', 'set': EXPO_CORE, 'mark': '원이 동심원 자리로 뜀'}]},
  {'t': 'b8', 'name': '전시 포스터: 원에서 동심원', 'look': 'expo', 'keys': [
     {'t': 'b8', 'set': {'textOn': False}},
     {'t': 'o6.879', 'set': {'textOn': True}, 'mark': '글자 판'},
     {'t': 'o7.477', 'set': {**EXPO_CORE, 'figCount': 5}},
     {'t': b(12, -F), 'set': UNROLL, 'ease': X.get('unrollEase', 'in')}]},
  {'t': 'b12', 'name': '상영회 포스터: 줄무늬 한 색씩', 'look': 'film', 'keys': [
     {'t': 'b12', 'set': {'textOn': False, 'srcC2': '#f08a24', 'srcC3': '#f08a24'}},
     {'t': 'o8.673', 'set': {'srcC2': '#d8402a'}, 'mark': '빨강 판'},
     {'t': 'o9.300', 'set': {'srcC3': '#f2c84b', 'textOn': True}, 'mark': '노랑 판 + 글자'},
     {'t': 'o9.625', 'set': {'figWander': 0.9, 'seed': 31}, 'mark': '채움 1: 시드 넘김'},
     {'t': 'o9.961', 'set': {'seed': 44}, 'mark': '채움 2: 시드 넘김'},
     {'t': 'o10.246', 'set': {'seed': 57}, 'mark': '채움 3: 시드 넘김'}]},
  {'t': 'o10.553', 'name': '음반 표지', 'look': 'record', 'keys': [
     {'t': 'o10.553', 'set': {'textOn': False, 'figSize': 70}},
     {'t': 'o11.773', 'set': {'textOn': True}, 'mark': '글자 판'},
     {'t': b(20, -F), 'set': {'figSize': 88}, 'ease': 'out'}]},
  {'t': 'b20', 'name': '진 표지: 분홍 판 다음 남색 판', 'look': 'zine', 'keys': [
     {'t': 'b20', 'set': {'srcC2': '#f4efe4', 'textColor': '#f4efe4', 'textGuard': 'off', 'misreg': 50}},
     {'t': 'o13.560', 'set': {'srcC2': '#3d5588', 'textColor': '#3d5588', 'textGuard': 'contrast'}, 'mark': '남색 판 어긋나게'},
     {'t': 'o13.874', 'set': {'misreg': 5}, 'mark': '판이 맞음 ("I\'m so in love")'}]},
  {'t': 'b24', 'name': '청첩장: 두 원이 겹침', 'look': 'invite', 'keys': [
     {'t': 'b24', 'set': {'figAngle': -70}},
     {'t': b(27), 'set': {'figAngle': -1.549}, 'ease': 'out'}]},
  {'t': 'o17.757', 'name': '폰 배경 1', 'look': 'wallType', 'radius': 0.11},
  {'t': 'o18.344', 'name': '폰 배경 2', 'look': 'wallRings', 'radius': 0.11},
  {'t': 'o18.947', 'name': '폰 배경 3 ("Whatever")', 'look': 'wallBars', 'radius': 0.11},
  {'t': 'o19.540', 'name': '폰 배경 4', 'look': 'wallDisc', 'radius': 0.11},
]
# build: flip through the stack, one new print per accent
build = [('o20.138', 'gig', {'seed': 9, 'figWander': 0.9, 'srcC1': '#00a95c', 'risoInk2': '#00a95c', 'textColor': '#00a95c', 'textGuard': 'off'}),
         ('o20.730', 'lecture', {'seed': 8, 'figWander': 0.9, 'srcC1': '#0078bf', 'risoInk1': '#0078bf'}),
         ('o21.357', 'expo', {'seed': 3, 'figWander': 0.9, 'cInk': '#1d1b1a', 'mInk': '#ff48b0', 'textAccent': '#1d1b1a'}),
         ('o21.943', 'film', {'seed': 21, 'figWander': 0.9, 'srcBg': '#1d2a4a', 'srcC1': '#f2c84b', 'srcC2': '#ff48b0', 'srcC3': '#f1e6d0'}),
         ('o22.547', 'record', {'seed': 4, 'figCount': 5, 'srcC1': '#ff48b0', 'risoInk1': '#ff48b0', 'srcC2': '#0078bf', 'risoInk2': '#0078bf', 'textColor': '#0078bf'}),
         ('o23.133', 'zine', {'seed': 33, 'srcC1': '#ff6c2f', 'risoInk1': '#ff6c2f', 'textAccent': '#ff6c2f'}),
         ('o23.429', 'invite', {'seed': 12, 'figWander': 0.7, 'srcC1': '#ff6c2f', 'risoInk1': '#ff6c2f', 'srcC2': '#00a95c', 'risoInk2': '#00a95c'}),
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
    # opening B: the end card is the first frame too; in the silence its letters fold into the dot, the disc lands on the downbeat
    shots[0] = {'t': 0, 'name': '끝 카드(처음)', 'look': 'end', 'keys': [
        {'t': 0, 'set': {'textOn': True, 'figSize': 184.293}},
        {'t': 0.2, 'set': {'textOn': False}, 'mark': '글자 판이 걷힘'},
        {'t': b(0, -F), 'set': {'figSize': 4}, 'ease': 'in'}]}
    END = END[:2]
shots.append({'t': 'b40', 'name': '끝 카드', 'look': 'end', 'keys': END})

sb = {'size': [1080, 1920] if lay == 'v' else [1920, 1080], 'end': 29.333, 'beats': A + 'lets-stay-together-beats.json',
      'accents': A + 'lets-stay-together-accents.json', 'on': 2, 'weave': 0, 'crf': 17,
      'ground': X.get('groundCol', '#2e2a26'),
      'stage': [127, 279, 953, 1238] if lay == 'v' else [80, 24, 1840, 1056],
      'looks': looks, 'shots': shots}
if lay == 'v':
    sb['zones'] = [{'x': 0, 'y': 0, 'w': 1, 'h': .14, 'label': 'top bar'}, {'x': 0, 'y': .65, 'w': 1, 'h': .35, 'label': 'caption'},
                   {'x': 0, 'y': .14, 'w': .06, 'h': .51}, {'x': .94, 'y': .14, 'w': .06, 'h': .51}, {'x': .89, 'y': .40, 'w': .11, 'h': .25, 'label': 'buttons'}]
for k, v in X.items():
    if k != 'looks': sb[k] = v
json.dump(sb, open(out, 'w'), indent=1, ensure_ascii=False)
