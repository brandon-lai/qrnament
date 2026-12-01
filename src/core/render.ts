import type { Layout, Ornament } from "./layout"
import { FEATURE, REGION } from "./layout"
import { PALETTE, css, hex, luma, mix, type RGB } from "./palette"

/**
 * The five numbers the generator tunes (the PRD's table). All run 0–1 except centerSize, which
 * is the share of the module's width the centre cell takes.
 */
export type Params = {
  /** How far centre cells go towards pure dark and pure light. */
  centerContrast: number
  /** Share of each module's width given to the centre cell (1/3 is an even 3 × 3 grid). */
  centerSize: number
  /** How light decoy centres are, from the mid tone (0) to the full light tone (1). */
  decoyTone: number
  /** How strongly the outer cells follow the tree's own texture rather than the mid tone. */
  outerContrast: number
  /** How far outer cells lean towards their module's value (0: pure texture). */
  lean: number
}

/** Draws in module units; each backend maps them to its own space. */
export interface Painter {
  rect(x: number, y: number, w: number, h: number, color: string): void
  circle(cx: number, cy: number, r: number, color: string): void
  polygon(points: number[], color: string): void
}

const P = {
  needleDark: PALETTE.needleDark.map(hex),
  needleLight: PALETTE.needleLight.map(hex),
  garland: PALETTE.garland.map(hex),
  snow: PALETTE.snow.map(hex),
  light: PALETTE.light.map(hex),
  mid: hex(PALETTE.mid),
  centerDark: hex(PALETTE.centerDark),
  centerLight: hex(PALETTE.centerLight),
}

function lightFor(feature: number, variant: number): RGB {
  if (feature === FEATURE.garland) return P.garland[variant]
  if (feature === FEATURE.snow) return P.snow[variant]
  if (feature === FEATURE.light) return P.light[variant]
  return P.needleLight[variant]
}

/** Where the module's three cell bands start, as fractions of the module. */
function bands(centerSize: number): [number, number, number, number] {
  const o = (1 - centerSize) / 2
  return [0, o, o + centerSize, 1]
}

export type DrawOptions = {
  /** The whole picture, margin included (module units): where the paper goes. */
  bounds?: { x0: number; y0: number; x1: number; y1: number }
  /** Skip the paper background (transparent PNG). */
  transparent?: boolean
  /** Superellipse exponent of the ornaments: 2 is a circle, higher is squarer. */
  shape?: number
  /** Debug: draw code modules as plain squares (no halftone, no texture). */
  plain?: boolean
}

/** Superellipse radius of (dx, dy): the ring a point lies on for an ornament of exponent n. */
export function ringRadius(dx: number, dy: number, n: number): number {
  if (n === 2) return Math.hypot(dx, dy)
  return Math.pow(Math.pow(Math.abs(dx), n) + Math.pow(Math.abs(dy), n), 1 / n)
}

/** Ornaments big enough to be finders get a rim of light foliage one module wide, as the code's own separator. */
export function haloOf(o: Ornament): number {
  return o.r >= 3 ? o.r + 1 : 0
}

/** Draws the whole tree. Same calls for the PNG and the SVG. */
export function drawTree(lay: Layout, p: Params, out: Painter, opts: DrawOptions = {}): void {
  const { cols, rows } = lay
  const clip = opts.bounds ?? { x0: 0, y0: 0, x1: cols, y1: rows }
  if (!opts.transparent) out.rect(clip.x0, clip.y0, clip.x1 - clip.x0, clip.y1 - clip.y0, PALETTE.paper)

  drawTrunk(lay, out)

  const b = bands(p.centerSize)
  // Brightness a light decoy centre adds over a code centre (which averages mid), spread over the
  // outer cells as extra darkness.
  const centreArea = p.centerSize * p.centerSize
  const lift = luma(mix(P.mid, P.centerLight, p.decoyTone)) - (luma(mix(P.mid, P.centerDark, p.centerContrast)) + luma(mix(P.mid, P.centerLight, p.centerContrast))) / 2
  const span = p.outerContrast * (luma(P.needleLight[0]) - luma(P.needleDark[0]))
  const payback = span > 0 ? (centreArea * lift) / ((1 - centreArea) * span) : 0
  const cw = cols * 3
  const cache = new Map<string, string>()
  const color = (c: RGB) => {
    const key = `${c[0] | 0},${c[1] | 0},${c[2] | 0}`
    let s = cache.get(key)
    if (!s) cache.set(key, (s = css(c)))
    return s
  }
  const shape = opts.shape ?? DEFAULT_SHAPE
  // Which modules sit near a haloed ornament, so the per-cell test only runs there.
  const halos = lay.ornaments.filter((o) => haloOf(o) > 0)
  const nearHalo = new Int16Array(cols * rows).fill(-1)
  halos.forEach((o, h) => {
    const r = haloOf(o)
    for (let y = Math.floor(o.cy - r); y <= Math.floor(o.cy + r); y++)
      for (let x = Math.floor(o.cx - r); x <= Math.floor(o.cx + r); x++) if (x >= 0 && y >= 0 && x < cols && y < rows) nearHalo[y * cols + x] = h
  })
  for (let y = Math.max(0, Math.floor(clip.y0)); y < Math.min(rows, Math.ceil(clip.y1)); y++) {
    for (let x = Math.max(0, Math.floor(clip.x0)); x < Math.min(cols, Math.ceil(clip.x1)); x++) {
      const region = lay.region[y * cols + x]
      if (region === REGION.outside) continue
      const halo = nearHalo[y * cols + x] >= 0 ? halos[nearHalo[y * cols + x]] : null
      const inCode = region === REGION.code
      const value = lay.lean[y * cols + x]
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 3; i++) {
          const k = (y * 3 + j) * cw + x * 3 + i
          if (opts.plain && inCode) {
            out.rect(x + i / 3, y + j / 3, 1 / 3, 1 / 3, value ? "#061a13" : "#fffdf5")
            continue
          }
          const feature = lay.feature[k]
          const variant = lay.variant[k]
          let c: RGB
          if (halo) {
            const cx = x + (b[i] + b[i + 1]) / 2, cy = y + (b[j] + b[j + 1]) / 2
            if (ringRadius(cx - halo.cx, cy - halo.cy, shape) < haloOf(halo)) {
              const glow = mix(lightFor(FEATURE.needle, variant), hex(PALETTE.ornaments[halo.hue][1]), 0.45)
              out.rect(x + b[i], y + b[j], b[i + 1] - b[i], b[j + 1] - b[j], color(glow))
              continue
            }
          }
          if (i === 1 && j === 1) {
            // The centre carries the data: dark or light, as far from mid as centerContrast says.
            // Decoys are light, by decoyTone.
            if (inCode) c = value ? mix(P.mid, P.centerDark, p.centerContrast) : mix(P.mid, P.centerLight, p.centerContrast)
            else c = mix(P.mid, P.centerLight, p.decoyTone)
          } else {
            // Darkness the picture asks for, leaned towards the module's value. Decoy outer cells
            // run a little darker, to pay back their light centres: on average a decoy module is
            // then exactly as bright as a code module, so the code's square doesn't show as a
            // darker patch.
            let want = (lay.darkness[k] / 255) * (1 - p.lean) + value * p.lean
            if (!inCode) want += payback
            const dark = lay.draw[k] / 255 < want
            const base = dark ? P.needleDark[variant] : lightFor(feature, variant)
            c = mix(P.mid, base, p.outerContrast)
          }
          out.rect(x + b[i], y + b[j], b[i + 1] - b[i], b[j + 1] - b[j], color(c))
        }
      }
    }
  }

  for (const o of lay.ornaments) drawOrnament(o, out, shape)
  drawStar(lay, out)
}

/**
 * Ornament shape, as a superellipse exponent (2 is a circle, higher is squarer). 14 is a square
 * glass bauble with softened corners, the way a stitched chart draws one. Apple Vision (the
 * iPhone camera's detector) finds square markers under blur far more reliably: on 20 long-link
 * trees it read 65 of 80 blurred images at 6, 75 at 10 and 77 at 14 (README, "Scan testing").
 */
export const DEFAULT_SHAPE = 14

/**
 * A bauble. The code's finders keep the scanner's 1:1:3:1:1 dark-light-dark ratio along every
 * line through the centre (outer ring 1, light ring 1, core 3 modules across); the alignment
 * pattern keeps 1:1:1. Fakes break the ratio, so a scanner never locks onto one.
 */
export function drawOrnament(o: Ornament, out: Painter, shape = DEFAULT_SHAPE): void {
  const [dark, light, glint] = PALETTE.ornaments[o.hue]
  const ring = (r: number, c: string) => (shape === 2 ? out.circle(o.cx, o.cy, r, c) : out.polygon(superellipse(o.cx, o.cy, r, shape), c))
  const u = o.r / 3.5
  // Cap and hook, in the light rim above the bauble. Pale gold, so the rim stays light to a
  // scanner: a dark cap there splits the finder's top run and the vertical ratio fails.
  out.rect(o.cx - 0.55 * u, o.cy - o.r - 0.42 * u, 1.1 * u, 0.5 * u, PALETTE.star[1])
  if (o.role === "finder") {
    ring(3.5, dark)
    ring(2.5, light)
    ring(1.5, dark)
  } else if (o.role === "align") {
    ring(2.5, dark)
    ring(1.5, light)
    ring(0.5, dark)
  } else if (o.role === "fake") {
    // Same size and colours, wrong ratios: a light core, a thick ring, or two thin rings.
    if (o.variant === 0) {
      ring(o.r, dark)
      ring(o.r * 0.72, light)
      ring(o.r * 0.45, dark)
      ring(o.r * 0.22, light)
    } else if (o.variant === 1) {
      ring(o.r, dark)
      ring(o.r * 0.6, light)
    } else {
      ring(o.r, dark)
      ring(o.r * 0.82, light)
      ring(o.r * 0.64, dark)
      ring(o.r * 0.2, light)
    }
  } else {
    ring(o.r, dark)
    ring(o.r * 0.55, light)
  }
  // A glint on the outer ring. Scanners check runs along lines through the centre at angles
  // that vary by decoder (jsQR's fourth line points at the image corner), so no angle is safe for
  // a light spot: the glint stays in the dark class (luma about 80), a sheen rather than a spark.
  const a = (215 * Math.PI) / 180
  out.circle(o.cx + Math.cos(a) * o.r * 0.84, o.cy + Math.sin(a) * o.r * 0.84, 0.26 * u, glint)
}

/** Points of a superellipse |x|^n + |y|^n = r^n. */
export function superellipse(cx: number, cy: number, r: number, n: number, steps = 56): number[] {
  const pts: number[] = []
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const ca = Math.cos(a), sa = Math.sin(a)
    pts.push(cx + r * Math.sign(ca) * Math.pow(Math.abs(ca), 2 / n), cy + r * Math.sign(sa) * Math.pow(Math.abs(sa), 2 / n))
  }
  return pts
}

function drawStar(lay: Layout, out: Painter): void {
  const { cx, cy, r } = lay.star
  const pts: number[] = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 === 0 ? r : r * 0.45
    pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  out.polygon(pts, PALETTE.star[2])
  const inner = pts.map((v, i) => (i % 2 === 0 ? cx + (v - cx) * 0.82 : cy + (v - cy) * 0.82))
  out.polygon(inner, PALETTE.star[0])
}

function drawTrunk(lay: Layout, out: Painter): void {
  const t = lay.trunk
  out.rect(t.x, t.y - 1, t.w, t.h + 1, PALETTE.trunk[1])
  for (let i = 1; i < t.w; i += 2) out.rect(t.x + i, t.y, 0.5, t.h, PALETTE.trunk[2])
}
