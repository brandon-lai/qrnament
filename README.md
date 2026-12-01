# Qrnament

**Paste a link, get a Christmas tree that phones can scan.** The whole tree is stitched from
small squares, and a real QR code sits in its lower half, drawn with the same squares, colours and
texture as the rest, so a person sees a tree and a phone camera sees a link.

Live: <https://qrnament.vercel.app>

Built from the PRD "Hidden QR Christmas Tree Generator" (Nov 30, 2026). Design direction and
tokens: [DESIGN.md](DESIGN.md).

## What it does

1. Paste a link. It's checked, and `https://` is added if it has no scheme.
2. **Generate tree.** The page encodes the link at error correction level H, lays out a tree
   around it, and searches for the lowest contrast at which two different decoders read the exact
   link back through nine distortions. A typical tree takes 0.6 to 2.5 seconds.
3. You get the least visible tree that passed, a **Scan test passed** badge, and a meter showing
   every contrast level that was tried.
4. **Reveal code** veils the tree and outlines the hidden code and its corner markers.
5. **Download PNG** (4096 px on the long side), **Download SVG**, **Copy image**, **Regenerate** (a
   new layout for the same link) and **Print mode** (re-tuned for printer ink spread).

Everything runs in the browser. The link is never sent anywhere: there is no backend, the page's
Content-Security-Policy allows connections only to its own origin, and the decoder's WebAssembly
is served from this site rather than a CDN. The check for this is in "Verification" below.

## How the code hides

Three techniques from the PRD, plus what testing added:

- **Halftone modules** (Chu et al., *Halftone QR Codes*, SIGGRAPH Asia 2013). Each module is a
  3 × 3 block of cells. Only the centre cell carries data; the other eight follow the picture:
  needles, garland, snow, fairy lights. The centre takes about 40% of the module's width.
- **Decoys.** Every module outside the code is drawn the same way, but with a light centre.
  Scanners read that as the blank quiet zone a code needs, so the code has no visible border.
  Decoy outer cells run slightly darker to pay back their light centres, so a decoy module is as
  bright on average as a code module, and the code's square doesn't show as a darker patch.
- **Ornament markers.** The three finder patterns are baubles whose rings keep the 1 : 1 : 3 : 1 : 1
  ratio, and the alignment pattern is a small bauble. Look-alike baubles elsewhere get the ratio
  wrong on purpose.
- **Light rims (added).** Every bauble big enough to be a finder sits in a one-module rim of pale
  needles, the reflection of the glass on the branches. A finder needs that light separator, and
  if only the real three had one, the rim would give them away. Before the rims, jsQR and ZXing
  locked onto texture next to the markers and failed every tree.
- **Square baubles (added).** Ornaments are superellipses with exponent 14: square glass baubles
  with softened corners. Round ones read fine in ZXing and jsQR but failed Apple Vision under
  blur on long links (below).

The **contrast search** moves along one "strength" axis from 0 (most hidden) to 1 (most robust),
which maps onto the PRD's five tuning numbers (`src/core/tune.ts`). The first half raises the
centre cells' contrast and size and the decoy centres' lightness; only past 0.5 do the outer cells
start leaning towards the data, which is what starts to show the code's blocks. The search runs
four candidates at once on Web Workers, from a ladder of 0.55, 0.60, 0.65 and 1.0, then narrows
until the bracket is 0.05 wide. A seed that fails at full strength is replaced; after three, the
page says the link won't scan and suggests a shortener.

## Scan testing

**The site's own test** (`src/core/stress.ts`), run on every candidate with ZXing (zxing-wasm)
and jsQR, both of which must read back the exact link:

| Case | What |
| --- | --- |
| Scaled to 25% | 512 px on the long side: a phone at arm's length from a printed page |
| Scaled to 50% | 1024 px |
| Full size, held close | the code plus its decoy ring, cropped from the 2048 px render |
| Light blur, heavy blur | Gaussian, 0.11 and **0.25** modules |
| Tilted 15° | perspective, seen from 1.8 picture-widths away |
| 20% brighter, 20% darker | |
| JPEG at quality 60 | the browser's own encoder |
| Printed (Print mode only) | dot gain, modelled as a gamma of 1.6 |

The heavy blur is 0.25 modules rather than the 0.22 first calibrated, because Apple Vision is
stricter about blur than either browser decoder (below).

**Validation against phone decoders.** The PRD warns that passing browser decoders doesn't
guarantee the iPhone Camera app will scan. Before shipping, 20 links of 22 to 68 characters ×
2 seeds were tuned exactly as the site does. Every one of the 480 images (the tuned tree, a 1024 px
preview and every stress case at the PRD's own strengths) was then decoded by:

- **Apple Vision** (`VNDetectBarcodesRequest`, the framework behind the iPhone Camera's code
  detection, run on a Mac);
- **WeChat's CNN detector and decoder** (OpenCV's `wechat_qrcode`), standing in for in-app
  scanners.

Results on the shipped engine: Apple Vision read **478 of 480**, WeChat **475 of 480**, and all
40 trees tuned. Every miss was on a single distorted image while the same tree's other images
read.

What validation changed along the way, in order:

| Finding | Change |
| --- | --- |
| jsQR and ZXing failed every tree at 25% | light rims round finder-sized baubles |
| Apple Vision failed blurred long-link trees (round baubles) | baubles went square: Vision read 65/80 blurred images at exponent 6, 75 at 10, 77 at 14 |
| Vision still missed some heavily blurred trees that passed the browser decoders | tuner's heavy blur 0.22 → 0.25 modules |
| A wider, fuller tree dropped WeChat to 257/480 | WeChat's detector judges the whole picture and loses a code that fills too little of it; the tree's base was slimmed (20 trees: 8 passed at half-width 0.53, 26 at 0.40, 38 at 0.36) |

**Not verified: real phones.** M1 of the PRD gates on scanning with an iPhone and an Android phone,
and M6 on the device matrix and the at-a-glance test with 10 or more people. Those need hands and
devices. The decoders above are the best automated stand-ins available, but the device matrix
(iPhone Camera, Google Lens, Samsung Camera, an in-app scanner; screen, laptop and printed page;
20 cm and 60 cm) and the "box the code in 5 seconds" test are still open and are the next step.

## The PRD's open questions

1. **Final name?** **Qrnament**: QR + ornament. The three corner markers are literally ornaments.
2. **Should Reveal code ship, since it spoils the trick?** Yes, off by default. It's the proof that
   the trick is real, which is half the fun of showing someone, and it doesn't change the image
   that's downloaded.
3. **One palette or themes?** One: classic green with cranberry, navy and teal baubles. Every
   colour in the tree belongs to a brightness class the scanner can rely on (dark under luma 60,
   light over 195), and each extra theme would need its own scan validation. Custom colours are
   also a v1 non-goal.
4. **Maximum link length?** **84 characters** (QR version 8 at level H). From 65 characters
   (version 8) the page warns that the code hides less well. Links from 85 to 119 characters
   (versions 9 and 10) tuned fine in the browser decoders but Apple Vision read only 76 of 96
   of their images, so they're refused with a suggestion to use a shortener.

Other decisions:

- **Vite + TypeScript, no framework.** The PRD asks for one page and a small bundle. Behaviour is
  native: a `<form>`, a real `<input type="url">`, `<input type="checkbox" role="switch">` for the
  two switches, `<details>` for "How the code hides". The page script is 23 KB gzipped; the
  decoders (ZXing's 946 KB WebAssembly and jsQR) load only in the workers.
- **Workers draw with OffscreenCanvas.** Where a browser lacks it, the same code runs on the main
  thread instead.
- **Print mode** tests the printer case too, then adds 0.08 of strength and re-tests.
- **mailto:, tel: and sms: links are accepted** besides web links.

## Development

```bash
npm install
npm run dev            # http://localhost:5173
npm test               # unit tests (vitest)
npm run build          # type check and production build into dist/
npx vite preview       # serves dist/ with the production headers from vercel.json
```

Scripts used for calibration (`scripts/`, run with `npx tsx`):

- `matrix.ts`: tunes every link in `links.txt` like the site does and writes each tree's
  stress images for outside decoders.
- `cases.ts`, `vsweep.ts`, `control.ts`: one tree's stress images; a strength sweep; the tree side
  by side with the same tree with its code swapped for decoys.
- `assets.ts`: the favicon, touch icon and OG card. The OG card's tree scans to the site.
- `palette.mjs`: the page's OKLCH ramps and their contrast pairs.

## Verification

- Unit tests for the blur (against a naive box filter), the shrink, the layout (no foliage above
  the tip; the code ringed by four decoy modules; no look-alike baubles in that ring) and the
  search (brackets every threshold to within 0.05; one round for typical trees; seed fallback;
  print floor).
- Rendered in headless Chrome at 1440, 768 and 390: empty, generating, done, Reveal code, a
  field error, a too-long link, a long-link warning with Print mode, "How the code hides" and the
  404 page.
- Generated with every outside host unreachable: no requests left localhost, and no CSP
  violations.
- Generation time: 0.6 to 1.2 s for 25- to 32-character links on a laptop, and about 0.8 s with
  the CPU throttled 4× and 8 cores reported. That's an estimate for the PRD's mid-range Android,
  not a measurement on one.
- Contrast: 0 failing pairs in every state at 1440 and 390; the lowest is the hint text, 5.55:1.
- Keyboard: every Tab stop is named and shows a ring.
