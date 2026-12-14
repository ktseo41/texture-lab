# 사용법: python3 music.py 곡.wav [--out assets/lets-stay-together-beats.json] [--demucs] [--clicks 확인용.wav] [--work 작업폴더]
# 곡 앞 45초에서 박자를 찾고, 마디 첫 박을 정하고, (--demucs) 목소리를 떼어 노래가 나오는 구간을 찾는다.
# 필요한 것: pip install -r requirements-music.txt  (librosa, soundfile, demucs; demucs는 처음 돌 때 htdemucs 모델을 인터넷에서 받음)
#
# 하는 일 (2026-12-14 영상에서 쓴 설정 그대로):
#  1. 박자 잡기: 22050Hz 모노, 앞 45초. onset_strength(hop 256) -> beat_track(hop 256, tightness 200)
#  2. 박자 다듬기: 타악기 성분(hpss margin 3)의 onset_strength(hop 128)에서 각 박 앞 60ms, 뒤 40ms 안의 가장 큰 봉우리로 옮기고,
#     앞뒤 4박(자기 포함 9박)으로 직선을 맞춰 고르게 편다. 남은 어긋남의 표준편차를 출력한다.
#  3. 마디 첫 박: 박마다 화음(크로마, hpss margin 2 화성 성분, hop 512) 변화량을 재서 4박 주기 중 화음이 가장 많이 바뀌는 자리를
#     마디 첫 박으로 본다. 킥(30–110Hz)·스네어(1.8–6kHz) 세기도 자리별로 출력한다.
#  4. (--demucs) 앞 45초를 htdemucs로 목소리/반주로 나누고, 목소리 크기(hop 256)가 곡 최대치 대비 -30dB를 넘는 구간(0.12초 이상)을 출력.
#     반주는 2박마다 대역별 세기를 출력한다(노래가 들어올 때 반주가 비켜 주는 것 확인).
#  5. (--clicks) 앞 31초에 모든 박(1.5kHz)과 마디 첫 박(3kHz, 더 크게) 클릭을 섞은 wav. 귀로 박자가 맞는지 확인.
import sys, os, json, subprocess
import numpy as np, librosa, soundfile as sf

args = sys.argv[1:]
song = args[0]
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
out = opt('--out'); work = opt('--work', 'music-work'); os.makedirs(work, exist_ok=True)
SR = 22050
y, _ = librosa.load(song, sr=SR, mono=True, duration=45)

# 1. 박자
oenv = librosa.onset.onset_strength(y=y, sr=SR, hop_length=256)
tempo, beats = librosa.beat.beat_track(onset_envelope=oenv, sr=SR, hop_length=256, units='time', tightness=200)
print(f'tempo {float(np.atleast_1d(tempo)[0]):.1f} BPM, {len(beats)} beats in 45 s')

# 2. 다듬기
yh3, yp3 = librosa.effects.hpss(y, margin=3.0)
oe = librosa.onset.onset_strength(y=yp3, sr=SR, hop_length=128); t = librosa.times_like(oe, sr=SR, hop_length=128)
snapped = []
for b in beats:
    m = (t >= b - 0.06) & (t <= b + 0.04); snapped.append(t[m][np.argmax(oe[m])])
snapped = np.array(snapped); idx = np.arange(len(beats)); ref = []
for i in idx:
    lo, hi = max(0, i - 4), min(len(beats), i + 5)
    ref.append(np.polyval(np.polyfit(idx[lo:hi], snapped[lo:hi], 1), i))
ref = np.array(ref)
print(f'snap shift median {np.median(snapped - beats) * 1000:+.0f} ms, residual sd {(snapped - ref).std() * 1000:.0f} ms')

# 3. 마디 첫 박
yh2, _ = librosa.effects.hpss(y, margin=2.0)
C = librosa.feature.chroma_cqt(y=yh2, sr=SR, hop_length=512)
Cs = librosa.util.sync(C, librosa.time_to_frames(ref, sr=SR, hop_length=512), aggregate=np.median)
Cs = Cs / (np.linalg.norm(Cs, axis=0) + 1e-9)
nov = np.array([1 - float(Cs[:, i] @ Cs[:, i - 1]) for i in range(2, Cs.shape[1])])   # nov[k] = 박 k+1 에서 화음 변화
nov = np.concatenate([[0], nov])
S = np.abs(librosa.stft(y, hop_length=256)); f = librosa.fft_frequencies(sr=SR); ts = librosa.times_like(S, sr=SR, hop_length=256)
def flux(lo, hi):
    e = np.log1p(S[(f >= lo) & (f < hi)] * 10); d = np.maximum(0, np.diff(e, axis=1, prepend=e[:, :1])).sum(0); return d / d.max()
kick, snare = flux(30, 110), flux(1800, 6000)
at = lambda sig, b: sig[(ts >= b - 0.05) & (ts <= b + 0.05)].max()
K = np.array([at(kick, b) for b in ref]); Sn = np.array([at(snare, b) for b in ref])
score = [nov[p::4][:len(nov[p::4])].mean() for p in range(4)]
for p in range(4): print(f'phase {p}: chord change {score[p]:.2f}  kick {K[p::4].mean():.2f}  snare {Sn[p::4].mean():.2f}')
phase = int(np.argmax(score)); print('bar starts on beat index phase', phase)

res = [{'i': int(i), 'bar': int((i - phase) // 4 + 1), 'beat': int((i - phase) % 4 + 1), 't': round(float(ref[i]), 3)} for i in idx if ref[i] < 45]
for r in res:
    if r['beat'] == 1 and r['t'] < 40: print(f"bar {r['bar']:2d}  beat {r['i']:2d}  {r['t']:.3f}s")
if out: json.dump(res, open(out, 'w'), indent=0); print('->', out)

# 4. 목소리
if '--demucs' in args:
    data, sr0 = sf.read(song, always_2d=True); info = sf.info(song)
    first = os.path.join(work, 'first45.wav'); sf.write(first, data[:45 * sr0], sr0, subtype=info.subtype)
    subprocess.run([sys.executable, '-m', 'demucs', '--two-stems=vocals', '-n', 'htdemucs', '-o', os.path.join(work, 'sep'), first], check=True)
    sep = os.path.join(work, 'sep', 'htdemucs', 'first45')
    v, _ = librosa.load(os.path.join(sep, 'vocals.wav'), sr=SR, mono=True); a, _ = librosa.load(first, sr=SR, mono=True)
    rv = librosa.feature.rms(y=v, hop_length=256)[0]; tv = librosa.times_like(rv, sr=SR, hop_length=256)
    db = 20 * np.log10(rv / np.abs(a).max() + 1e-9); act = db > -30; segs = []; on = None
    for i, x in enumerate(act):
        if x and on is None: on = tv[i]
        if not x and on is not None:
            if tv[i] - on > 0.12: segs.append((round(float(on), 2), round(float(tv[i]), 2)))
            on = None
    print('vocal segments (s):', segs)
    nv, _ = librosa.load(os.path.join(sep, 'no_vocals.wav'), sr=SR, mono=True)
    P = np.abs(librosa.stft(nv, hop_length=512)) ** 2; tp = librosa.times_like(P, sr=SR, hop_length=512)
    bands = {'sub': (30, 90), 'bass': (90, 250), 'mid': (250, 2000), 'pres': (2000, 6000), 'hat': (6000, 11000)}
    print('band energy of accompaniment per 2 beats (dB):  ' + ' '.join(bands))
    for i in range(0, min(len(ref) - 2, 44), 2):
        m = (tp >= ref[i]) & (tp < ref[i + 2])
        print(f'  beat {i:2d} {ref[i]:6.2f}s ' + ' '.join(f'{10 * np.log10(P[(f2 >= lo) & (f2 < hi)][:, m].sum(0).mean() + 1e-9):5.1f}'
                                                   for f2 in [librosa.fft_frequencies(sr=SR)] for lo, hi in bands.values()))

# 5. 클릭
if opt('--clicks'):
    y44, _ = librosa.load(song, sr=44100, mono=True, duration=31)
    bt = [r['t'] for r in res if r['t'] < 31]; br = [r['t'] for r in res if r['t'] < 31 and r['beat'] == 1]
    c = librosa.clicks(times=bt, sr=44100, length=len(y44), click_freq=1500, click_duration=0.03) * 0.35 \
        + librosa.clicks(times=br, sr=44100, length=len(y44), click_freq=3000, click_duration=0.05) * 0.5
    sf.write(opt('--clicks'), np.clip(y44 * 0.8 + c, -1, 1), 44100); print('->', opt('--clicks'))
