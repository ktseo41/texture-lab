#!/bin/sh
# 사용법: sh build.sh 곡.wav [출력폴더]
# 2026-12-14 홍보 영상 두 벌(세로·가로)을 처음부터 다시 만든다:
#   소리 없는 mp4 -> 곡을 0:00부터 입힌 확인용 mp4 -> 0.5초마다 한 장씩 모은 밑그림표.
# 앱 개발 서버가 떠 있어야 한다(저장소 루트에서 npm run dev). 주소가 기본(http://localhost:5173/)과 다르면 TEXLAB_URL 로.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
SONG=${1:?곡 wav 파일 경로를 주세요}
OUT=${2:-$HERE/out}
export PYTHONDONTWRITEBYTECODE=1
mkdir -p "$OUT"
for k in vertical horizontal; do
  python3 "$HERE/rec2.py" "$HERE/storyboards/2026-12-14-$k.json" "$OUT/promo-$k.mp4"
  python3 "$HERE/mux.py" "$OUT/promo-$k.mp4" "$SONG" "$OUT/promo-$k-preview-audio.mp4"
  python3 "$HERE/sheet.py" "$OUT/promo-$k.mp4" "$OUT/contact-$k.jpg" 0.5 10
done
