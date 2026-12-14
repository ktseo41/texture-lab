# TEXTURE LAB_

**English** | [한국어](README.ko.md)

![TEXTURE LAB — CMYK halftone texture with ghosted text](docs/readme-hero.png)

A parametric web tool for generating **CMYK halftone · print grunge · grain gradient** textures — plus a text layer that gets screened into the pattern along with everything else.

**Live demo → https://ktseo41.github.io/texture-lab/**

## Features

- **CMYK halftone screening** — per-channel angles/offsets, 5 dot shapes, dot gain, jitter, edge roughness, plate misregistration
- **Source stage** — organic color blobs (1–5 colors), linear gradient, backlit light curves (crisp rim, wide falloff, lens fringe, a warm flare where two meet), a soft color glow on black, or your own uploaded image
- **Print grunge** — turbulence warp, CMY flecks, dust/speckle
- **Fractal glass** — patterned-glass look with refraction, chromatic dispersion, frost, and a line fade. 4 glass patterns modelled on photos of real glass: vertical flutes, wavy flutes, a pyramid grid, and square lens cells that go from clear to mosaic to per-cell repeats as refraction rises
- **Film grain** — mono or chroma noise, sized 1–6 px, optionally gathered into the mid tones
- **Text layer** — size is a share of the canvas's shorter side, and a line that would run off the canvas shrinks to fit (the panel says by how much). Either crisp on top of every effect, or drawn into the source so it halftones/grains together with the artwork. 4 fonts (Pretendard heavy/regular, Noto Serif KR, IBM Plex Mono), alignment, line height, letter spacing, automatic wrapping (word breaks, per character for runs without spaces); drag it on the canvas
- **Screenshot layer** — load, drop or paste (Ctrl/⌘+V) an image (e.g. an app screenshot) and it sits crisp over the texture with size, rounded corners, shadow and a hairline edge; drag it on the canvas. Stacking: texture, screenshot, text on top. Images are not part of share links
- **Deterministic seeds** — the same seed always renders the same texture
- **Shareable URLs** — the whole state is encoded into `?p=`, so any texture is a link. Links from before the text-size change render the same unless they had text on a portrait canvas or a line wider than the canvas
- **Visual preset picker** — 8 factory presets + your own, shown as small renders at the current aspect ratio (your own are flagged and can be deleted on the tile); arrow keys move through them. Saved presets live in localStorage, and JSON save/open sits under the panel
- **Variations** — a 3×3 sheet over the stage with nearby versions of the current design (seed only, colors only, a little shape change in one part, or a big shake, with "keep colors" / "keep seed" locks). Text and screenshot stay in every tile; click one to use it
- **Undo / redo** — about 50 steps, ⌘Z / Ctrl+Z and ⇧⌘Z / Ctrl+Y (plus buttons). A slider or canvas drag is one step; text fields keep their own undo
- **Two interface themes** — BRUTAL (print-shop brutalism) and CALM (a quiet neutral-grey studio, so dark glows and pastels are judged without a colour cast); remembered per browser
- **Format presets** — 1:1, 4:5, 9:16 story, 16:9, 1.91:1 link preview, A poster (1240×1754 design size: ×2 = A4 at 300 dpi, ×3 = A3 above 300 dpi), plus swap orientation
- **Resolution-independent export** — width/height are the design size; export at ×1–×4 redraws the same picture with more pixels (every pixel-sized setting is scaled, noise stays put), as PNG download or copied to the clipboard. Switching presets keeps your canvas size, text, screenshot and export scale
- **Guides** — safe zones per format (story UI bands, 3:4 profile-grid crop, poster margin) plus thirds, on screen only; desktop 100% view to inspect dots
- Korean/English/Japanese UI
- **Mobile layout** — stage and panel stack on narrow screens; tap the preview to switch between fit-to-screen and actual size, with size and zoom shown

## Panel layout

The panel follows the order you work in: **size / format → look** (preset picker, SEED, variations, undo / redo, RESET) **→ source → halftone → glass → grunge → grain → text → screenshot**. Effects switch on and off from their section header without opening it; turbulence lives in the halftone section because it bends the dots. The export bar (scale, output size, COPY, PNG) stays at the bottom of the panel while it scrolls; link and JSON actions sit in a small row at the end. Theme and language are in the one-line header.

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static build in dist/
npm run preview  # preview the build
```

## Architecture

```
src/
  engine/          render engine (fully separated from the UI)
    random.js      seeded hash · value noise — same seed, same result
    source.js      source stage: color blobs / linear gradient / uploaded image / text
    halftone.js    CMYK separation + per-channel rotated screens. Channel layers
                   are cached; misregistration is applied at composite time,
                   so no re-raster
    glass.js       fractal glass: 4 patterns (flutes, pyramids, lens cells), refraction, dispersion, frost, line fade
    grain.js       film grain (noise cache) + dust / ink flecks
    pipeline.js    source → halftone → fractal glass → speckle → grain orchestration,
                   with per-stage caching
  state/
    params.js      DEFAULTS + factory presets
    url.js         diff-from-defaults encoded to ?p= as base64url (share links)
    presetIO.js    preset JSON export / import
    history.js     undo / redo snapshots
    mutate.js      variations: nearby designs within each control's min / max / step
  ui/
    controls.js    declarative control defs → DOM, conditional visibility, header switches
    presetGrid.js  visual preset picker
    variations.js  the 3×3 variations sheet
    thumbs.js      small renders for both
  styles/
    base.css       structure / layout (theme-agnostic)
    themes.css     BRUTAL and CALM themes
```

Planned text-layer extensions (alignment options, box wrapping, rotation, fonts) are documented in [docs/text-layer-roadmap.md](docs/text-layer-roadmap.md).

## Deploying

Run `npm run build` and drop `dist/` on any static host (base is `./`, so GitHub Pages subpaths work).

- GitHub Pages: this repo auto-deploys on push to `main` via GitHub Actions
- Cloudflare Pages / Netlify / Vercel: connect the repo, build command `npm run build`, output `dist`
