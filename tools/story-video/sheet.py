# 사용법: python3 sheet.py video.mp4 out.jpg [간격초=0.5] [열=10] [시작초] [끝초]  -> 간격마다 한 장씩 시각을 적은 밑그림표
import sys, subprocess, tempfile, glob, os
from PIL import Image, ImageDraw, ImageFont
v, out = sys.argv[1], sys.argv[2]
step = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5; cols = int(sys.argv[4]) if len(sys.argv) > 4 else 10
t0 = float(sys.argv[5]) if len(sys.argv) > 5 else 0; t1 = float(sys.argv[6]) if len(sys.argv) > 6 else 1e9
d = tempfile.mkdtemp()
subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', v, '-vf', f"select='gte(t,{t0})*lte(t,{t1})*isnan(prev_selected_t)+gte(t-prev_selected_t,{step}-0.001)*gte(t,{t0})*lte(t,{t1})',scale=-2:360", '-vsync', '0', f'{d}/%04d.png'], check=True)
fs = sorted(glob.glob(f'{d}/*.png')); ims = [Image.open(f) for f in fs]
w, h = ims[0].size; rows = (len(ims) + cols - 1) // cols
sh = Image.new('RGB', (cols * (w + 4), rows * (h + 22)), (30, 30, 30)); dr = ImageDraw.Draw(sh)
font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 15)
for i, im in enumerate(ims):
    x, y = (i % cols) * (w + 4), (i // cols) * (h + 22)
    sh.paste(im, (x, y + 20)); dr.text((x + 4, y + 2), f'{t0 + i * step:.1f}s', fill=(255, 220, 0), font=font)
sh.save(out, quality=88)
