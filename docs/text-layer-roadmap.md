# 텍스트 레이어 — 향후 확장 메모

현재: 멀티라인 내용 · 크기(% 짧은 변, 캔버스보다 넓으면 줄여 맞춤) · 위치 X/Y(%) · 색 · 불투명도, 그리고 1단계 UI 개선에서 추가된 것:

- **놓는 위치** `textPlace` — `source`(기본, 소스에 그려 망점·유리·그레인과 함께 분해. 예전 링크가 같은 그림이 되도록 기본값 유지) / `top`(모든 효과와 스크린샷 위에 또렷하게).
- **정렬** `textAlign` left/center/right — 블록은 textX/textY 중심, 행은 블록 안에서 정렬.
- **폰트** `textFont` — heavy(Pretendard 800, 원래 글꼴) / regular(Pretendard 500) / serif(Noto Serif KR 700, index.html CDN) / mono(IBM Plex Mono 600).
  캔버스는 이미 로드된 웹폰트만 쓰므로 main.js `ensureTextFont()`가 `document.fonts.load(spec, text)`로 필요한 글리프를 받고 `bumpFontGen()` 후 다시 그림.
- **행간/자간** `textLine`(× 크기, 기본 0.98), `textTrack`(em, 기본 -0.03). canvas letterSpacing이 없는 브라우저는 글자 단위로 그려 대신함.
- **자동 줄바꿈** `textWrap` — 캔버스 너비의 %(0 = 끔). 띄어쓰기에서 끊고, 그보다 긴 말(띄어쓰기 없는 한국어·일본어, 긴 URL)은 글자 단위.
- **드래그 이동** — 캔버스에서 블록을 끌면 textX/textY가 바뀜(main.js, `textBox()`로 히트 테스트).

아직 안 만든 것 (요청 시 추가):

- **넘치면 크기 축소(fit)** — 줄바꿈 후에도 박스보다 크면 글자 크기를 줄이기.
- **회전** — textAngle(°). 소스 단계 회전이라 할프톤 각도와 간섭 없음.
- **커스텀 웹폰트 URL 입력.**
- **다중 레이어** — 텍스트 블록 여러 개 (배열 파라미터 필요 — URL 인코딩 스키마 확장 필요). 현재 범위는 "배경 + 하나의 주제"라 보류.

구현 위치: 레이아웃·그리기는 `src/engine/text.js`(소스와 맨 위 양쪽에서 같은 함수), 파라미터는 `src/state/params.js`,
UI는 `src/ui/controls.js`의 `g-text` 그룹. 소스에 그려질 때 영향을 주는 새 파라미터는 반드시 `sourceKey()`에 포함할 것
(소스 캐시 무효화). 맨 위 배치일 때는 오버레이라 `sourceKey()`에서 텍스트를 뺀다. 길이는 모두 캔버스 크기 비율(글자 크기는 짧은 변)이라
내보내기 배율(`scaleParams`)이 따로 손댈 것이 없다. URL 상태는 DEFAULTS와 타입이 같으면 자동으로 통과된다.
