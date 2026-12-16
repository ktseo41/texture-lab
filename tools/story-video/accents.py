# 사용법: python3 accents.py 곡.wav [--out assets/lets-stay-together-accents.json] [--to 30.5]
# 곡에서 실제로 소리가 "치는" 순간(onset)을 찾아 종류를 붙인다. 박자 표(마디·박 격자)와 달리 엇박의 관악기,
# 드럼 채움의 스네어, 노래가 들어오는 순간처럼 격자에 없는 자리도 잡는다. 2026-12-15 세 번째 영상의 컷 맞추기에 썼다.
#
# 하는 일:
#  1. 22050Hz 모노, 앞 --to초. 전체 소리의 onset_strength(hop 128 = 5.8ms)로 librosa onset_detect(delta 0.12, wait 6)
#  2. 타악기/화성 성분으로 나누고(hpss margin 2) 띠마다 세기 변화(스펙트럼 flux)를 잰다:
#     스네어 = 타악기 1.8–6kHz, 킥 = 타악기 30–120Hz, 관악기·노래 = 화성 250–2500Hz. 곡의 상위 1% 값으로 나눠 0–1 남짓으로 맞춤
#  3. 종류: 세 띠 중 가장 센 것(0.6 이상), 전체 세기 1.1 이상이면 "hit"(밴드 전체가 같이 침).
#     노래 시작은 README 3장의 demucs 측정값(10.50, 13.80, 18.9, 23.4초)에서 ±0.15초 안의 가장 가까운 onset에 "vocal"을 붙인다
#  4. 박자 표에 대한 자리(beat: 10.5 = 10번 박과 11번 박 사이 가운데)도 적는다
# 필요한 것: requirements-music.txt (librosa, soundfile, numpy, scipy)
import sys, os, json
import numpy as np, librosa

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
song = args[0]
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
out = opt('--out', os.path.join(HERE, 'assets', 'lets-stay-together-accents.json'))
to = float(opt('--to', 30.5))
SR, HOP = 22050, 128
VOCAL = [10.50, 13.80, 18.9, 23.4]

y, _ = librosa.load(song, sr=SR, mono=True, duration=to)
yh, yp = librosa.effects.hpss(y, margin=2.0)
f = librosa.fft_frequencies(sr=SR, n_fft=1024)


def flux(sig, lo, hi):
    S = np.abs(librosa.stft(sig, n_fft=1024, hop_length=HOP))
    m = (f >= lo) & (f < hi)
    B = np.log1p(10 * S[m])
    d = np.r_[0, np.maximum(0, np.diff(B, axis=1)).sum(0)]
    return d / np.percentile(d, 99)


snare, kick, horn = flux(yp, 1800, 6000), flux(yp, 30, 120), flux(yh, 250, 2500)
oe = librosa.onset.onset_strength(y=y, sr=SR, hop_length=HOP)
t = librosa.times_like(oe, sr=SR, hop_length=HOP)
on = librosa.onset.onset_detect(onset_envelope=oe, sr=SR, hop_length=HOP, units='frames', backtrack=False, delta=0.12, wait=6)
oen = oe / np.percentile(oe, 99)
beats = [b['t'] for b in json.load(open(os.path.join(HERE, 'assets', 'lets-stay-together-beats.json')))]

rows = []
for i in on:
    w = slice(max(0, i - 2), i + 3)
    tt = float(t[i])
    j = max(0, min(len(beats) - 2, int(np.searchsorted(beats, tt)) - 1))
    pos = j + (tt - beats[j]) / (beats[j + 1] - beats[j])
    s = {'snare': float(snare[w].max()), 'kick': float(kick[w].max()), 'horn': float(horn[w].max())}
    kind = max(s, key=s.get) if max(s.values()) >= 0.6 else 'soft'
    if oen[i] >= 1.1:
        kind = 'hit'
    rows.append({'t': round(tt, 3), 'kind': kind, 'strength': round(float(oen[i]), 2), 'beat': round(pos, 2),
                 'snare': round(s['snare'], 2), 'kick': round(s['kick'], 2), 'horn': round(s['horn'], 2)})
for v in VOCAL:
    near = [r for r in rows if abs(r['t'] - v) <= 0.15]
    if near:
        min(near, key=lambda r: abs(r['t'] - v))['vocal'] = True
json.dump(rows, open(out, 'w'), indent=0, ensure_ascii=False)
print(f'{len(rows)} onsets in {to}s -> {out}')
for r in rows:
    print(f"  {r['t']:7.3f}s  b{r['beat']:6.2f}  {r['kind']:5s} {'vocal' if r.get('vocal') else '     '}  세기 {r['strength']:.2f}  스네어 {r['snare']:.2f} 킥 {r['kick']:.2f} 관 {r['horn']:.2f}")
