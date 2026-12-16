# 2026-12-16 다섯 번째 영상(motion.py로 그림):
# - 컷 1: 빈 종이(질감 있는 크림 용지) 19프레임 정지 후 첫 음(o0.662) 1프레임 앞(f19)에 반전 포스터가 쾅 찍힘
# - 0–8.1초(컷 2, 3, 4): 모든 시각 사건을 음원 onset 1–2프레임 앞에 배치(cut-early), 예측(anticipation)과 정지(hold),
#   큰 충격(전면 반전)에서 세밀한 판 맞춤·리브 간격으로 전개
# - 컷 4 After Midnight: 연속 보간 대신 박자에 맞춘 5단계 step으로 빛 곡선 전개
# - 컷 8–9(초록의 온도, botanicalPass): 판형별 adaptive 배치 규칙, 판형에 따라 아치가 커지고 줄어드는 리듬 유지
# - 컷 10(심야 영사실, speedBars): textBleed 0, 한 줄 제목과 줄무늬 분리
# - 끝 이음매: 마지막 스네어(o29.147) 1프레임 앞(f873)에 빈 종이(paper)로 복귀, f879 -> f0 동일 종이
#
# 사용법 (tools/story-video 에서):
#   python3 motion_boards5.py v storyboards/2026-12-16-v5-vertical.json         세로(릴스, 아래 35% 비움)
#   python3 motion_boards5.py s storyboards/2026-12-16-v5-vertical-story.json   세로(스토리·일반)
#   python3 motion_boards5.py h storyboards/2026-12-16-v5-horizontal.json       가로
# 지킬 것: 한 점에서 뻗는 살(햇살 무늬) 금지. 흰·크림 바탕 가운데 주황·빨강 원 하나만 있는 프레임 금지.
import json, sys

lay, out = sys.argv[1], sys.argv[2]
X = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
A = '../assets/'
F = 1 / 30
LEAD = float(X.get('lead', -F))


def b(x, off=0):
    return f'b{x:g}' + (f'{off:+.4f}' if off else '')


def o(t, off=None):
    d = LEAD if off is None else off
    return f'o{t:.3f}' + (f'{d:+.4f}' if d else '')


PRISM = {'figX': 57.927, 'figY': 30.292, 'figSize': 64.685}
GLASS0 = {'fgRefract': 0, 'fgShade': 0, 'fgFrost': 0, 'fgDispersion': 0}
GLASS1 = {'fgRefract': 150, 'fgShade': 0.4, 'fgFrost': 14, 'fgDispersion': 0.5, 'fgWidth': 34}
NOCT_BODY = 'Side A & B   LP\n새벽 두 시의 녹음'

# Cut 1 blank textured cream paper (riso paper-fibre stage + subtle grain + dust)
PAPER_OVER = {
    'srcMode': 'figure', 'figSize': 0, 'textOn': False,
    'printMode': 'riso', 'htOn': True, 'paper': '#f4efe4', 'srcBg': '#f4efe4',
    'risoDensity': 0, 'risoGrain': 0, 'risoTooth': 0.25,
    'grainAmt': 0.06, 'grainChroma': 0.04, 'dust': 0.12, 'seed': 6,
}

# Cut 2 opening slam: full-polarity colour inversion (charcoal ground, cream disc, pink title; owner pick 2026-12-16)
GIG_INV_OVER = {
    'figWander': 0, 'figX': 84.66, 'figY': 67.786, 'figSize': 96.765,
    'htOn': False, 'srcBg': '#181614', 'srcC1': '#f4efe4',
    'textOn': True, 'textBlend': 'normal', 'textColor': '#f4efe4',
    'textAccentOn': True, 'textAccent': '#ff48b0',
    'grainAmt': 0.12, 'grainChroma': 0.05,
}

looks = {
    'paper':     {'w': 1080, 'h': 1350, 'over': PAPER_OVER},
    'gigInv':    {'preset': 'overprint', 'w': 1080, 'h': 1350, 'over': GIG_INV_OVER},
    'gig':       {'preset': 'overprint', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, 'figX': 84.66, 'figY': 67.786, 'figSize': 96.765}},
    'prism':     {'preset': 'prismFlute', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, **PRISM}},
    'noct':      {'preset': 'nocturneArc', 'w': 1080, 'h': 1350, 'over': {'textBody': NOCT_BODY}},
    'glitch':    {'preset': 'glitchStripes', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, 'figX': 50.051, 'figY': 77.384, 'figSize': 19.916, 'figAngle': -4.122}},
    'lens':      {'preset': 'lensLetters', 'w': 1080, 'h': 1350, 'over': {}},
    'xerox':     {'preset': 'xeroxRiot', 'w': 1080, 'h': 1350, 'over': {}},
    'bot':       {'preset': 'botanicalPass', 'w': 1080, 'h': 1350, 'over': {}},
    'botTicket': {'like': 'bot', 'w': 600, 'h': 1500},
    'botBook':   {'like': 'bot', 'w': 600, 'h': 1800},
    'botBanner': {'like': 'bot', 'w': 1500, 'h': 500},
    'botSquare': {'like': 'bot', 'w': 1080, 'h': 1080},
    'speed':     {'preset': 'speedBars', 'w': 1080, 'h': 1350, 'over': {}},
    'end':       {'preset': 'bigDots', 'w': 1080, 'h': 1350, 'over': {'figWander': 0, 'figX': 48.16, 'figY': 54.912, 'figSize': 184.293, 'figAngle': -94.643}},
}
looks.update(X.get('looks', {}))

# o5.985 lands at -18.3ms with -0.0333 (f179); -0.0500 lands at f178 (-51.7ms, symmetric 9f+9f with f169 and f187)
noct_s1_t = o(5.985, -0.0500) if abs(LEAD + F) < 0.005 else o(5.985)

shots = [
    # Cut 1: cold open on textured cream paper, dead-still hold 19 frames (f0..f18)
    {'t': 0, 'name': '빈 종이 (콜드 오픈)', 'look': 'paper', 'keys': []},

    # Cut 2a: big impact full-polarity inversion slam on first note (f19..f38)
    {'t': o(0.662), 'name': '공연 포스터: 반전 강타', 'look': 'gigInv', 'keys': []},

    # Cut 2b: polarity flip to positive riso -> register lock -> anticipation -> match-cut lock
    {'t': o(1.324), 'name': '공연 포스터: 정판 리소', 'look': 'gig', 'keys': [
        {'t': o(1.324), 'set': {'textOn': True, 'misreg': 60}},
        {'t': o(1.945), 'set': {'misreg': 4}, 'mark': '판이 맞음'},
        {'t': o(2.276), 'set': {'figX': 70, 'figY': 54, 'figSize': 78}, 'mark': '예측 도약'},
        {'t': o(2.566), 'set': {'textOn': False, **PRISM}, 'mark': '글자 걷힘 + 매치컷 자리'},
    ]},

    # Cut 3: prism match-cut slam -> coarse glass -> full glass+title -> tight pitch -> wide anticipation
    {'t': o(3.170), 'name': '전시 포스터: 원 위로 골유리', 'look': 'prism', 'keys': [
        {'t': o(3.170), 'set': {'textOn': False, **GLASS0}},
        {'t': o(3.791), 'set': {'fgRefract': 90, 'fgShade': 0.28, 'fgFrost': 8, 'fgDispersion': 0.3, 'fgWidth': 52}, 'mark': '거친 유리 판'},
        {'t': o(4.441), 'set': {**GLASS1, 'textOn': True}, 'mark': '유리 완성 + 글자 판'},
        {'t': o(4.748), 'set': {'fgWidth': 22}, 'mark': '리브 간격 좁힘'},
        {'t': o(5.375), 'set': {'fgWidth': 88, 'fgRefract': 190}, 'mark': '예측: 리브 넓힘'},
    ]},

    # Cut 4: After Midnight 5 discrete beat-stepped light curve states (zero drift)
    {'t': o(5.683), 'name': '음반 표지: 빛 곡선 5단계', 'look': 'noct', 'keys': [
        {'t': o(5.683), 'set': {'textOn': False, 'streakCurve': 0.00, 'streakWidth': 10, 'gradAngle': 78, 'streakRainbow': 0.25, 'streakHue': 0.30}},
        {'t': noct_s1_t, 'set': {'streakCurve': 0.35, 'streakWidth': 18, 'gradAngle': 70, 'streakRainbow': 0.40, 'streakHue': 0.45}, 'mark': '빛 곡선 1단계'},
        {'t': o(6.281), 'set': {'streakCurve': 0.75, 'streakWidth': 30, 'gradAngle': 62, 'streakRainbow': 0.55, 'streakHue': 0.55}, 'mark': '빛 곡선 2단계'},
        {'t': o(6.879), 'set': {'textOn': True, 'streakCurve': 0.90, 'streakWidth': 34, 'gradAngle': 60, 'streakRainbow': 0.55, 'streakHue': 0.60}, 'mark': '빛 곡선 3단계 + 글자 판'},
        {'t': o(7.477), 'set': {'streakCurve': 1.05, 'streakWidth': 62, 'gradAngle': 56, 'streakRainbow': 0.80, 'streakHue': 0.65}, 'mark': '빛 곡선 4단계 (확장)'},
    ]},

    # Cut 5-7: unchanged from v4
    {'t': 'b12', 'name': '쇼케이스 포스터: 줄 속 글리치', 'look': 'glitch', 'keys': [
        {'t': 'b12', 'set': {'textOn': False, 'figY': 50, 'figSize': 100, 'misreg': 40}},
        {'t': 'o8.673', 'set': {'misreg': 6}, 'mark': '글리치 망점이 판에 맞음'},
        {'t': 'o9.300', 'set': {'textOn': True, 'figY': 77.384, 'figSize': 19.916}, 'mark': '줄이 아래로 모이고 글자 판'},
        {'t': 'o9.625', 'set': {'seed': 31, 'misreg': 30}, 'mark': '글리치 1'},
        {'t': 'o9.961', 'set': {'seed': 44, 'misreg': 6}, 'mark': '글리치 2'},
        {'t': 'o10.246', 'set': {'seed': 57, 'misreg': 30}, 'mark': '글리치 3'},
    ]},
    {'t': 'o10.553', 'name': '페스티벌 포스터: 색 번짐이 글자 속으로', 'look': 'lens', 'keys': [
        {'t': 'o10.553', 'set': {'textOn': False, 'glowSize': 60}},
        {'t': 'o11.773', 'set': {'glowSize': 110}, 'ease': 'out'},
        {'t': 'o11.773+0.0001', 'set': {'textOn': True}, 'mark': '글자가 창이 됨'},
        {'t': b(20, -F), 'set': {'glowSize': 85}, 'ease': 'inout'},
    ]},
    {'t': 'b20', 'name': '공연 포스터: 복사기 그런지', 'look': 'xerox', 'keys': [
        {'t': 'b20', 'set': {'textOn': False, 'seed': 12}},
        {'t': 'o13.560', 'set': {'textOn': True}, 'mark': '검정 판이 떨어지며 제목이 뚫림'},
        {'t': 'o13.874', 'set': {'seed': 11}, 'mark': '복사 1 ("I\'m so in love")'},
        {'t': 'o14.164', 'set': {'seed': 30}, 'mark': '복사 2'},
        {'t': 'o14.750', 'set': {'seed': 47}, 'mark': '복사 3'},
    ]},

    # Cut 8-9: botanicalPass with adaptive layout; arch grows and shrinks across formats
    {'t': 'b24', 'name': '초대권: 아치 속 그레인 그라디언트', 'look': 'bot', 'keys': [
        {'t': 'b24', 'set': {'textOn': False, 'blobScale': 60}},
        {'t': 'o16.556', 'set': {'textOn': True}, 'mark': '글자 판'},
        {'t': 'o17.757', 'set': {'blobScale': 110}, 'ease': 'inout'},
    ]},
    {'t': 'o17.757', 'name': '판형 1: 입장권 2:5', 'look': 'botTicket', 'keys': [{'t': 'o17.757', 'set': {'blobScale': 110}}]},
    {'t': 'o18.344', 'name': '판형 2: 책갈피 1:3', 'look': 'botBook', 'keys': [{'t': 'o18.344', 'set': {'blobScale': 110}}]},
    {'t': 'o18.947', 'name': '판형 3: 배너 3:1 ("Whatever")', 'look': 'botBanner', 'keys': [{'t': 'o18.947', 'set': {'blobScale': 110}}]},
    {'t': 'o19.540', 'name': '판형 4: 정사각 1:1', 'look': 'botSquare', 'keys': [{'t': 'o19.540', 'set': {'blobScale': 110}}]},
]

# Cut 10 build: speedBars uses updated preset + figWander 0.25; other 7 unchanged from v4
build = [
    ('o20.138', 'speed', {'seed': 21, 'figWander': 0.25}),
    ('o20.730', 'prism', {'srcBg': '#0f5c46', 'srcC1': '#e2a93a', 'srcC3': '#0a3a2c', 'seed': 4}),
    ('o21.357', 'noct', {'streakHue': 0.15, 'seed': 3, 'streakCurve': 0.6}),
    ('o21.943', 'glitch', {'seed': 9, 'srcBg': '#ff48b0', 'srcC1': '#1d2a8a'}),
    ('o22.547', 'xerox', {'seed': 77}),
    ('o23.133', 'lens', {'srcC1': '#2f5bff', 'srcC2': '#21c4a8', 'srcC3': '#e04ad8', 'glowY': 55}),
    ('o23.429', 'bot', {'seed': 9, 'srcBg': '#3f7fd0', 'srcC1': '#14285a', 'srcC3': '#9fc4f0', 'blobScale': 95}),
    ('o24.340', 'gig', {'seed': 15, 'figWander': 0.9}),
]
for t, lk, ov in build:
    shots.append({'t': t, 'name': f'넘기기: {lk}', 'look': lk, 'keys': [{'t': t, 'set': ov}]})

# Cut 11 end card + clean 7-frame return to blank paper at final snare (o29.147-0.0333 = f873)
shots.append({'t': 'b40', 'name': '끝 카드', 'look': 'end', 'keys': [
    {'t': 'b40', 'set': {'textOn': False}},
    {'t': 'o25.542', 'set': {'textOn': True}, 'mark': '글자 판'},
]})
shots.append({'t': o(29.147, -F), 'name': '빈 종이 (이음매)', 'look': 'paper', 'keys': []})

STAGE = {'v': [127, 279, 953, 1238], 's': [80, 280, 1000, 1525], 'h': [80, 24, 1840, 1056]}[lay]
sb = {
    'size': [1920, 1080] if lay == 'h' else [1080, 1920],
    'end': 29.333,
    'beats': A + 'lets-stay-together-beats.json',
    'accents': A + 'lets-stay-together-accents.json',
    'on': 2, 'weave': 0, 'crf': 17,
    'ground': X.get('groundCol', '#2e2a26'),
    'stage': STAGE, 'looks': looks, 'shots': shots,
}
if lay == 'v':
    sb['zones'] = [
        {'x': 0, 'y': 0, 'w': 1, 'h': .14, 'label': 'top bar'},
        {'x': 0, 'y': .65, 'w': 1, 'h': .35, 'label': 'caption'},
        {'x': 0, 'y': .14, 'w': .06, 'h': .51},
        {'x': .94, 'y': .14, 'w': .06, 'h': .51},
        {'x': .89, 'y': .40, 'w': .11, 'h': .25, 'label': 'buttons'},
    ]
if lay == 's':
    sb['zones'] = [
        {'x': 0, 'y': 0, 'w': 1, 'h': .14, 'label': 'name, close'},
        {'x': 0, 'y': .80, 'w': 1, 'h': .20, 'label': 'reply'},
        {'x': 0, 'y': .14, 'w': .06, 'h': .66},
        {'x': .94, 'y': .14, 'w': .06, 'h': .66},
    ]
for k, v in X.items():
    if k not in ('looks', 'lead'):
        sb[k] = v

json.dump(sb, open(out, 'w'), indent=1, ensure_ascii=False)
