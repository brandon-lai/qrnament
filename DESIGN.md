---
name: Qrnament
description: >-
  A one-page tool that hides a link inside a Christmas tree: paste a link, get a tree a phone
  camera scans. The tree is the artifact and the page is a quiet, papery workbench around it, the
  way a gift tag sits beside the present.
colors:
  primary: "#275844"
  primary-hover: "#1f4133"
  on-primary: "#f3f8f6"
  background: "#f4f8f4"
  well: "#eaefeb"
  surface-hover: "#dee3df"
  border: "#cad4cc"
  input-edge: "#5d665e"
  text: "#222a24"
  text-muted: "#5d665e"
  selected-tint: "#e3f2eb"
  on-selected-tint: "#1f4133"
  error: "#822a33"
  error-tint: "#f2ecec"
  on-error-tint: "#602127"
  warning-tint: "#f2ede7"
  on-warning-tint: "#48361b"
  focus: "#317158"
  tree-paper: "#f3eee3"
typography:
  display:
    fontFamily: Jersey 15 Charted
    fontSize: 88px
    fontWeight: 400
    lineHeight: 0.9
    letterSpacing: 0em
  headline:
    fontFamily: Jost
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.01em
  body:
    fontFamily: Jost
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: Jost
    fontSize: 15px
    fontWeight: 500
    lineHeight: 1.3
  small:
    fontFamily: Jost
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
rounded:
  control: 10px
  frame: 22px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 40px
  3xl: 64px
  4xl: 96px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
    typography: "{typography.label}"
    height: 48px
    padding: 0 20px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
  button-quiet:
    backgroundColor: "{colors.well}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    typography: "{typography.label}"
    height: 44px
  button-quiet-hover:
    backgroundColor: "{colors.surface-hover}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
  link-field:
    backgroundColor: "{colors.background}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    typography: "{typography.body}"
    height: 48px
  link-field-edge:
    backgroundColor: "{colors.input-edge}"
    textColor: "{colors.on-primary}"
  link-field-focus:
    backgroundColor: "{colors.focus}"
    textColor: "{colors.on-primary}"
  hint:
    backgroundColor: "{colors.background}"
    textColor: "{colors.text-muted}"
    typography: "{typography.small}"
  divider:
    backgroundColor: "{colors.border}"
    textColor: "{colors.text}"
  error-message:
    backgroundColor: "{colors.background}"
    textColor: "{colors.error}"
    typography: "{typography.small}"
  preview-frame:
    backgroundColor: "{colors.tree-paper}"
    rounded: "{rounded.frame}"
  notice-warning:
    backgroundColor: "{colors.warning-tint}"
    textColor: "{colors.on-warning-tint}"
    rounded: "{rounded.control}"
  notice-error:
    backgroundColor: "{colors.error-tint}"
    textColor: "{colors.on-error-tint}"
    rounded: "{rounded.control}"
  badge-passed:
    backgroundColor: "{colors.selected-tint}"
    textColor: "{colors.on-selected-tint}"
    rounded: "{rounded.control}"
    typography: "{typography.small}"
---

# Qrnament: design

## The mode and the scene

**Experience, with one Operate strip.** The tree is the artifact; the page around it is one
field, one button and a handful of quiet actions. Nothing competes with the picture.

**Scene:** someone at a laptop or on a phone in December, making a card, a party invite or a
Secret Santa note, in ordinary indoor daylight. They'll print the result or post it. That says
light: a papery page the tree sits on, the way it will sit on a printed card.

## The world

The mechanism in one sentence: *a picture made of tiny squares, where only the centre of each
square talks to the camera.*

The rut for this category is a dark "QR generator" dashboard: a colour picker, a logo upload and
a code in a white box. This product is the opposite of a QR code in a white box.

Things from the audience's world, across materials:
- **Cross-stitch charts and knitted Christmas jumpers** (fabric, grid): a picture built from
  small squares, read square by square. This is the mechanism exactly.
- Paper gift tags and string (paper).
- Glass baubles and their brass caps (glass, metal).
- A shop window's fairy lights (light).
- Advent calendar doors (card).
- Pine needles and snow on a branch (nature).

**Chosen: the knitted jumper / cross-stitch chart.** The tree is drawn like a stitched chart:
every module is a 3 × 3 block of stitches, the branches are chevrons like a knitted fir, the
garland and snow are stitches of their own, and the baubles are square-ish glass, the way a chart
draws them (square markers also scan far better; see the README). The page around it is the chart's paper. This is why
the display face is Jersey 15 Charted, a pixel face whose letters carry a faint stitched grid: the
wordmark is set in the same grid the tree is.

## Colour posture

**Restrained page, full palette inside the tree.** The page is tinted linen with one pine accent
used on the single filled button and the focus ring. The tree owns every other colour: needles,
cranberry, navy and teal baubles, gold. The page never competes with it.

Ramps are generated with culori in OKLCH (`scripts/palette.mjs`), one hue per ramp: linen (hue
150, chroma ≤ 0.016), pine (165), cranberry (18) for errors and amber (75) for the long-link
warning. Pine's hue was sampled from the tree's own deep needle (`#103426`, OKLCH h ≈ 165), so
the button and the branches are the same green.

Measured pairs (culori `wcagContrast`):

| Pair | Ratio |
| --- | --- |
| Body text (linen-900) on page (linen-50) | 13.74 |
| Muted text (linen-600) on the well (linen-100) | 5.12 |
| Button label (pine-50) on primary (pine-700) | 7.63 |
| Passed badge (pine-800) on its tint (pine-100) | 9.76 |
| Error (cranberry-800) on its tint (cranberry-100) | 10.31 |
| Warning (amber-800) on its tint (amber-100) | 9.92 |
| Focus ring (pine-600) on page | 5.39 (3:1 needed) |
| Field edge (linen-600) on page | 5.55 (3:1 needed) |

The lowest measured pair on the rendered page is recorded at the bottom after `contrast.mjs`.

The tree's own palette (`src/core/palette.ts`) is a different system with one rule: every colour
belongs to a brightness class. Dark cells sit under luma 60 of 255, light cells over 195, in both
Rec. 601 and Rec. 709, because scanners read brightness and nothing else. Hue is free, and that
freedom is the camouflage.

## Type

- **Jersey 15 Charted** (OFL, Soft Type Project): the wordmark only, at display size. One role.
- **Jost** (OFL, variable): everything else, 400 for body, 500 for labels and buttons, 600 for
  the one headline. A geometric sans with the round, friendly shapes of a holiday card without
  being a script.

## Shape, depth and motion

- Radii: 10px on every control and notice (none of them nest); the preview frame is a separate
  surface at 22px.
- Depth is a shadow ring over a transparent border on the preview frame only. Everything else is
  flat on the paper.
- Press: scale 0.96 over 150ms ease-out, motion-safe only, never when disabled.
- **The one authored moment** is the stitching: when a tree passes, it is stitched into the empty
  chart row by row from the trunk up, each row filling left to right, over 720ms. Under reduced
  motion it cross-fades.
- Generating shows the real search: every strength tried appears as a tick on the contrast
  meter as its result comes in. The Generate button carries a small spinner and "Testing…" for
  the moment before the first results arrive; on a re-run the status area keeps its height, so
  the buttons below it don't move.

## The signature

**"Reveal code".** Toggle it and the hidden code's outline draws itself over the tree, with the
three corner baubles ringed; toggle it off and it's a tree again. It's the trick and its proof in
one control, which is why it ships (README, open questions). It sits directly under the tree,
beside the caption that names the link the tree opens, not among the other actions.

The `link-field-edge` and `link-field-focus` entries describe the field's 1px edge and its focus
ring, which need 3:1 against the page (5.55 and 5.39); the linter checks every component as a
text pair, so their `textColor` is a placeholder that keeps it from flagging a pair nothing
renders.

## Measured on the rendered page

`contrast.mjs` on every state (empty, done with the long-link warning and "How the code hides"
open, field error, 404) at 1440 and 390: 0 failing pairs. **Lowest: the hint text, linen-600 on the
page, 5.55:1.**

## Conventions

- The quiet buttons (Download, Copy, Regenerate) are tonal fills on the well colour, not a second
  primary: sloplint's F4 counts them as filled, and that's dismissed.
- Disabled buttons only exist while a tree is being tested; they're exempt from text contrast
  (WCAG 1.4.3), and sloplint's warning 40 on them is dismissed. They change fill, ink, edge and
  cursor, not just opacity.
- The switches are native checkboxes with `role="switch"`; transitions-agent lists them as a
  hand-rolled toggle, which they aren't.
- The busy spinner loops at 800ms linear, the one motion outside the UI duration scale.

## Known lint notes

- sloplint gate 20 (no Hallmark stamp) is Hallmark's own bookkeeping, not a page defect.
