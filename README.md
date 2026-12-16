# TEXTURE LAB_

**English** | [한국어](README.ko.md)

![TEXTURE LAB — CMYK halftone texture with ghosted text](docs/readme-hero.png)

A parametric web tool for generating **CMYK halftone · print grunge · grain gradient** textures — plus a text layer that gets screened into the pattern along with everything else.

**Live demo → https://ktseo41.github.io/texture-lab/**

## Features

- **Two modes** — **Simple** (the default for new visitors): pick a size, a look and a palette, move three sliders, set text in a template, drop an image, download. **Studio**: every parameter in detail. Both are views of the same state: switching never changes the picture, and links and JSON files are the same in both. The mode is remembered per browser, never put in the link
- **22 looks** — 9 picked posters first: six that put an original texture up front and take only the composition from classic posters (*Ribbed Glass*, a disc bent by fluted glass; *Glass Letters*, glass inside the title; *Night Arc*, a light curve; *Photocopy*, print grunge seen through a cut-out title; *Glitch Stripes*, pop glitch inside bars; *Garden Pass*, grain gradient in an arch window) and three built on one flat shape (*Overprint*, *Big Dot Type*, *Retro Stripes*); then the 8 texture presets; then *Soft Riso* and 4 template looks with a background, a print effect and a text layout with sample words (*Late Set*, *Soul Revue*, *Quiet Line*, *Night Walk*)
- **Shape and texture** — a shape can sit over any texture source: *paint in* (drawn into the picture, so the dots and the glass take it too), *texture window* (the texture shows only inside the shape, plain paper outside, with an optional ink-spread edge) or *glass window* (the glass bends only inside it). Shapes: disc, stripes, rings, huge type, panel, arch. The title of a layout can also be a window onto the texture (*title fill: texture*), or go into the texture while the small lines stay crisp on top (*title only into texture*)
- **Palettes** — 8 colour sets (Chestnut, Avocado, Sunset, Teal & tan, Blue Note, Riso inks, Bone, Oxblood), each a ground, 3–4 colours and a text ink, applied in one click: the source colours fitted to the source mode, the paper and riso inks, and a text ink that reads on the ground
- **Three macro sliders** (simple mode) — *Strength*, *Wear* and *Pattern size* each move several real parameters of whatever is switched on, from the look's own values in the middle of the slider (table in [docs/design-notes.md](docs/design-notes.md) §7)
- **Text layouts** — besides the original single block, four templates with named lines: record sleeve, gig poster, quote card and book cover. Each places a top line, a large title, an italic second line, body copy and a bottom line; empty lines are left out and the rest stays balanced. Sizes are shares of the canvas's shorter side, so 4:5, 9:16, 16:9 and the A poster all hold together
- **Type setups** — four pairings of a display face, small caps and an italic: *Soft Seventies* (Fraunces + Gowun Batang), *Book Garamond* (EB Garamond + Noto Serif KR Light), *Modern Editorial* (Instrument Serif and Sans + MaruBuri), *Hahmlet* (one family, heavy and light). Fonts load the first time a setup is used, and only the glyphs the text needs
- **Risograph print mode** — instead of CMYK dots, the picture is split into 2–3 spot inks (six curated ink sets or your own), printed as a sandy grain with mottle, paper tooth and drums slightly off register
- **Letterpress** — the text is pressed into the paper: a shallow impression with a shadow on the upper inner wall, ink squeezed to the stroke edges, uneven ink
- **CMYK halftone screening** — per-channel angles/offsets, 5 dot shapes, dot gain, jitter, edge roughness, plate misregistration
- **Source stage** — organic color blobs (1–5 colors), linear gradient, backlit light curves (crisp rim, wide falloff, lens fringe, a warm flare where two meet), a soft color glow on black, or your own uploaded image
- **Print grunge** — turbulence warp, CMY flecks, dust/speckle
- **Fractal glass** — patterned-glass look with refraction, chromatic dispersion, frost, and a line fade. 4 glass patterns modelled on photos of real glass: vertical flutes, wavy flutes, a pyramid grid, and square lens cells that go from clear to mosaic to per-cell repeats as refraction rises
- **Film grain** — mono or chroma noise, sized 1–6 px, optionally gathered into the mid tones
- **Text block** — size is a share of the canvas's shorter side, and a line that would run off the canvas shrinks to fit (the panel says by how much). Either crisp on top of every effect, or drawn into the source so it halftones/grains together with the artwork. 4 fonts (Pretendard heavy/regular, Noto Serif KR, IBM Plex Mono), alignment, line height, letter spacing, automatic wrapping (word breaks, per character for runs without spaces); drag it on the canvas
- **Screenshot layer** — load, drop or paste (Ctrl/⌘+V) an image (e.g. an app screenshot) and it sits crisp over the texture with size, rounded corners, shadow and a hairline edge; drag it on the canvas. Stacking: texture, screenshot, text on top. Images are not part of share links
- **Deterministic seeds** — the same seed always renders the same texture
- **Shareable URLs** — the whole state is encoded into `?p=`, so any texture is a link. Links from before the text-size change render the same unless they had text on a portrait canvas or a line wider than the canvas
- **Visual preset picker** — 22 factory looks + your own, shown as small renders at the current aspect ratio in three labelled sections: Posters, Textures, and Earlier looks folded behind a button (your own get a section on top) (your own are flagged and can be deleted on the tile); arrow keys move through them. Saved presets live in localStorage, and JSON save/open sits under the panel
- **Variations** — a 3×3 sheet over the stage with nearby versions of the current design (seed only, colors only, a little shape change in one part, or a big shake, with "keep colors" / "keep seed" locks). Text and screenshot stay in every tile; click one to use it
- **Undo / redo** — about 50 steps, ⌘Z / Ctrl+Z and ⇧⌘Z / Ctrl+Y (plus buttons). A slider or canvas drag is one step; text fields keep their own undo
- **Two interface themes** — BRUTAL (print-shop brutalism) and CALM (a quiet neutral-grey studio, so dark glows and pastels are judged without a colour cast); remembered per browser. Both use comfortable targets: buttons and chips at least 40 px tall (44 px on touch screens), icon buttons 40×40, 36 px slider rows with an 18 px thumb
- **Format presets** — 1:1, 4:5, 9:16 story, 16:9, 1.91:1 link preview, A poster (1240×1754 design size: ×2 = A4 at 300 dpi, ×3 = A3 above 300 dpi), ticket 2:5 (600×1500, ×2 = 2×5 in at 600 dpi), bookmark 1:3 (600×1800, ×2 = 2×6 in at 600 dpi) and header banner 3:1 (1500×500), plus swap orientation
- **Resolution-independent export** — width/height are the design size; export at ×1–×4 redraws the same picture with more pixels (every pixel-sized setting is scaled, noise stays put), as PNG download or copied to the clipboard. Switching presets keeps your canvas size, text, screenshot and export scale
- **Guides** — safe zones per format (story UI bands, 3:4 profile-grid crop, poster margin) plus thirds, on screen only; desktop 100% view to inspect dots
- Korean/English/Japanese UI
- **Mobile layout** — stage and panel stack on narrow screens; tap the preview to switch between fit-to-screen and actual size, with size and zoom shown

## Panel layout

The header holds the wordmark, theme and language, and under it the **Simple | Studio** switch.

**Simple mode** fits on one screen at 1440×900 (the text section folds when there is no text):

1. **Size** — six format chips drawn in their proportions, and swap orientation
2. **Look** — the 22 looks as thumbnails, **Shuffle** (a new seed and a light nudge of the look; colours stay), **9 variations**, undo / redo
3. **Color & feel** — the 8 palettes as swatches (the one in use is marked, or the strip says the colours are the look's own or custom), then *Strength*, *Wear* and *Pattern size*
4. **Text** — a switch, five template cards, four type-setup cards with a sample in each face, the fields the chosen template uses, *crisp on top / into the pattern*, letterpress on or off
5. **Image** — one drop zone in two halves: *print it* (the photo becomes the source the effects go onto) or *place on top* (the crisp screenshot layer)

The bottom bar has *Normal ×1* and *Print ×3* with the output size under each, COPY, PNG and a **⋯** menu with copy link and JSON save / open.

**Studio mode** is the full panel: **size / format → look** (preset picker, SEED, variations, undo / redo, RESET) **→ source → print (halftone or riso) → glass → grunge → grain → text → screenshot**. Sections start folded except size, look and the effects that are on. Effects switch on and off from their section header without opening it; turbulence lives in the print section because it bends the dots. The export bar (×1–×4, output size, COPY, PNG) stays at the bottom of the panel while it scrolls; link and JSON actions sit in a small row at the end.

## Fonts and licenses

Interface: Pretendard and IBM Plex Mono. Text on the canvas: Pretendard, IBM Plex Mono and Noto Serif KR (the original four fonts), and for the type setups Fraunces, Gowun Batang, EB Garamond, Noto Serif KR Light, Instrument Serif, Instrument Sans, MaruBuri and Hahmlet. All are under the SIL Open Font License 1.1. They are loaded from Google Fonts, jsDelivr (Pretendard) and Naver's font CDN (MaruBuri); nothing is bundled. MaruBuri is not split into subsets, so Korean text in the Modern Editorial setup downloads one file of about 430 KB.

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
    source.js      source stage: color blobs / linear gradient / light streaks / glow / uploaded image / text
    halftone.js    CMYK separation + per-channel rotated screens. Channel layers
                   are cached; misregistration is applied at composite time,
                   so no re-raster
    riso.js        risograph: split into 2–3 spot inks, grain, mottle, paper tooth, drum offsets
    text.js        the single text block (size, wrapping, fit)
    lockup.js      text layout templates: one layout routine reading template data
    figure.js      one flat shape: as the whole source, painted into a texture, or as
                   the window a texture shows through (with an ink-spread edge)
    typesets.js    type setups: face, weight, tracking and leading per text role
    fonts.js       webfonts registered lazily under aliases (subsets kept)
    fontload.js    load exactly the glyphs a text needs before it is drawn
    letterpress.js the text pressed into the paper
    overlay.js     the screenshot layer
    glass.js       fractal glass: 4 patterns (flutes, pyramids, lens cells), refraction, dispersion, frost, line fade
    grain.js       film grain (noise cache) + dust / ink flecks
    pipeline.js    source → halftone → fractal glass → window → speckle → grain orchestration,
                   with per-stage caching
  state/
    params.js      DEFAULTS + factory presets
    palettes.js    palettes and riso ink sets as data, applyPalette()
    macros.js      simple mode's three sliders: which params each moves, and how
    url.js         diff-from-defaults encoded to ?p= as base64url (share links)
    presetIO.js    preset JSON export / import
    history.js     undo / redo snapshots
    mutate.js      variations: nearby designs within each control's min / max / step
  ui/
    controls.js    declarative control defs → DOM, conditional visibility, header switches (studio)
    simple.js      simple mode's panel: format chips, palette strip, sliders, text cards, image halves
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
