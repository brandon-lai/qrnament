import type { Code } from "./encode"
import { rng } from "./random"

/** Decoy squares between the code and any edge, ornament or trunk (the scanner's quiet zone). */
export const RING = 4

/** What a module is part of. */
export const REGION = { outside: 0, foliage: 1, code: 2 } as const

/** What the picture shows in a cell; picks its colour. */
export const FEATURE = { needle: 0, garland: 1, snow: 2, light: 3 } as const

export type Ornament = {
  /** Centre and radius in module units. */
  cx: number
  cy: number
  r: number
  /** finder and align carry the code; fake and bauble only look like them. */
  role: "finder" | "align" | "fake" | "bauble"
  /** Which of the palette's ornament colourways. */
  hue: number
  /** Fakes only: which wrong ring pattern. */
  variant: number
}

export type Layout = {
  seed: number
  cols: number
  rows: number
  /** REGION per module, row-major. */
  region: Uint8Array
  /** Top-left module of the code. */
  codeX: number
  codeY: number
  /** For every module: the value its outer cells lean towards (code: the data; decoys: a random stand-in). */
  lean: Uint8Array
  /**
   * Per cell (3 × cols by 3 × rows): the picture's darkness (0–255), a fixed uniform draw (0–255)
   * the darkness is compared against, the FEATURE and a colour variant. Fixed by the seed, so a
   * contrast change re-renders the same tree.
   */
  darkness: Uint8Array
  draw: Uint8Array
  feature: Uint8Array
  variant: Uint8Array
  ornaments: Ornament[]
  star: { cx: number; cy: number; r: number }
  trunk: { x: number; y: number; w: number; h: number }
  /** Silhouette: half-width per module row (0 above the tip). */
  halfWidth: Float32Array
}

type Tier = { top: number; bottom: number; topHalf: number; bottomHalf: number }

/**
 * Lays the tree out around the code: the code sits low and centred where the tree is widest,
 * with at least RING decoy modules on every side, then tiers narrow to a star, and a trunk sits
 * below. Ornament spots and the cell-level picture are drawn from the seed.
 */
export function layout(code: Code, seed: number): Layout {
  const random = rng(seed)
  const N = code.size
  const S = N + 2 * RING

  // A classic three-tier tree, in units of its foliage height: each tier's top is tucked under
  // the one above, so the outline steps in at every tier, as a drawn Christmas tree does. The
  // tree is then made just tall enough that the code and its decoy ring fit inside it, rather
  // than widening rows to make room: widened rows give the lower tiers straight sides and square
  // shoulders that outline exactly where the code is.
  // The base is kept slim (half-width 0.36 of the height) and the lowest tier starts wide (0.23),
  // so the code fills enough of the picture. WeChat's detector looks at the whole picture at once
  // and stopped finding codes that filled too little of it: on 20 trees, 8 passed at a base of
  // 0.53, 26 at 0.40, 38 at 0.36; and on 28 long-link trees, a lowest tier starting at 0.17 lost
  // 61 of 336 WeChat decodes where 0.23 lost 13 (README, "Scan testing").
  const SHAPE = [
    { y0: 0, y1: 0.38, w0: 0.012, w1: 0.2 },
    { y0: 0.27, y1: 0.64, w0: 0.06, w1: 0.3 },
    { y0: 0.5, y1: 1, w0: 0.23, w1: 0.36 },
  ]
  const JITTER = 0.55
  const unitWidth = (y: number) => {
    let hw = 0
    for (const t of SHAPE) if (y >= t.y0 && y <= t.y1) hw = Math.max(hw, t.w0 + (t.w1 - t.w0) * Math.pow((y - t.y0) / (t.y1 - t.y0), 0.85))
    return hw
  }
  // The code's box (code plus ring) sits one row above the bottom edge.
  const fits = (H: number) => {
    for (let r = H - 1 - S; r < H - 1; r++) if (unitWidth((r + 0.5) / H) * H - JITTER < S / 2 + 0.6) return false
    return true
  }
  let foliageH = Math.ceil(1.6 * S)
  while (!fits(foliageH)) foliageH++

  const marginTop = Math.round(0.11 * S) + 2
  const tipY = marginTop
  const bottom = tipY + foliageH
  // Top-down: where tiers overlap, the upper one hangs in front.
  const tiers: Tier[] = SHAPE.map((t) => ({ top: tipY + t.y0 * foliageH, bottom: tipY + t.y1 * foliageH, topHalf: t.w0 * foliageH, bottomHalf: t.w1 * foliageH }))

  const trunkH = Math.max(4, Math.round(0.1 * S))
  const rows = bottom + trunkH + 2
  let cols = Math.ceil(2 * Math.max(...SHAPE.map((t) => t.w1)) * foliageH + 2 * JITTER + 3)
  if ((cols - N) % 2 !== 0) cols++
  const mid = cols / 2

  const halfWidth = new Float32Array(rows)
  const jitter = new Float32Array(rows)
  for (let y = 0; y < rows; y++) jitter[y] = (random() - 0.5) * 2 * JITTER
  for (let y = 0; y < rows; y++) {
    const yc = y + 0.5
    let hw = 0
    for (const t of tiers) {
      if (yc < t.top || yc > t.bottom) continue
      const f = (yc - t.top) / (t.bottom - t.top)
      hw = Math.max(hw, t.topHalf + (t.bottomHalf - t.topHalf) * Math.pow(f, 0.85))
    }
    halfWidth[y] = hw > 0 ? Math.max(0.5, hw + jitter[y] * Math.min(1, hw / 6)) : 0
  }

  const codeX = (cols - N) / 2
  const codeY = bottom - 1 - RING - N

  const region = new Uint8Array(cols * rows)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dx = Math.abs(x + 0.5 - mid)
      // Rows above the tip have no width: with an odd column count the centre column sits at dx = 0.
      if (y < bottom && halfWidth[y] > 0 && dx <= halfWidth[y]) region[y * cols + x] = REGION.foliage
    }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) region[(codeY + y) * cols + codeX + x] = REGION.code

  // Outer cells lean towards the module's value: the data inside the code, a random stand-in
  // elsewhere, so decoys carry the same light and dark blocks as the code.
  const lean = new Uint8Array(cols * rows)
  for (let i = 0; i < lean.length; i++) lean[i] = random() < 0.5 ? 1 : 0
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) lean[(codeY + y) * cols + codeX + x] = code.dark[y * N + x]

  // Ornaments: the code's own markers first, then look-alikes spread over the rest of the tree.
  const ornaments: Ornament[] = []
  for (const [fx, fy] of code.finders) {
    ornaments.push({ cx: codeX + fx + 3.5, cy: codeY + fy + 3.5, r: 3.5, role: "finder", hue: Math.floor(random() * 3), variant: 0 })
  }
  for (const [ax, ay] of code.aligns) {
    ornaments.push({ cx: codeX + ax + 0.5, cy: codeY + ay + 0.5, r: 2.5, role: "align", hue: Math.floor(random() * 3), variant: 0 })
  }
  const keepOut = { x0: codeX - RING, y0: codeY - RING, x1: codeX + N + RING, y1: codeY + N + RING }
  const foliageArea = halfWidth.reduce((a, b) => a + 2 * b, 0)
  const codeArea = N * N
  const density = 3 / codeArea
  const wantFakes = Math.max(3, Math.round((foliageArea - codeArea) * density * 1.3))
  const wantBaubles = Math.max(2, Math.round(((foliageArea - codeArea) * code.aligns.length) / codeArea) + 2)
  const place = (r: number, role: Ornament["role"], count: number) => {
    let placed = 0
    for (let attempt = 0; attempt < 4000 && placed < count; attempt++) {
      const cy = tipY + 4 + random() * (bottom - tipY - 4)
      const row = Math.floor(cy)
      const hw = halfWidth[row] ?? 0
      if (hw < r + 1.5) continue
      const cx = mid + (random() * 2 - 1) * (hw - r - 1)
      const clear =
        cx + r + 0.5 < keepOut.x0 || cx - r - 0.5 > keepOut.x1 || cy + r + 0.5 < keepOut.y0 || cy - r - 0.5 > keepOut.y1
      if (!clear) continue
      // Inside the silhouette all round, so it reads as hanging on the tree.
      const top = Math.max(0, Math.floor(cy - r)), bot = Math.min(rows - 1, Math.floor(cy + r))
      if (Math.abs(cx - mid) + r + 0.8 > Math.min(halfWidth[top], halfWidth[bot])) continue
      if (ornaments.some((o) => Math.hypot(o.cx - cx, o.cy - cy) < o.r + r + 2.5)) continue
      ornaments.push({ cx, cy, r, role, hue: Math.floor(random() * 3), variant: Math.floor(random() * 3) })
      placed++
    }
  }
  place(3.5, "fake", Math.ceil(wantFakes / 2))
  place(3, "fake", Math.floor(wantFakes / 2))
  place(2.5, "bauble", wantBaubles)

  // The cell-level picture: each tier shaded from deep under the tier above to light at its
  // snow-tipped lower edge, darker on the right (light from the upper left), with a garland
  // swag and a scatter of fairy lights.
  const cw = cols * 3
  const ch = rows * 3
  const darkness = new Uint8Array(cw * ch)
  const draw = new Uint8Array(cw * ch)
  const feature = new Uint8Array(cw * ch)
  const variant = new Uint8Array(cw * ch)
  const swags = tiers.map((t) => ({ y0: t.top + (t.bottom - t.top) * (0.3 + random() * 0.15), sag: (t.bottom - t.top) * (0.3 + random() * 0.1), tilt: (random() - 0.5) * 0.18 }))
  // Fairy lights: two-cell-square bulbs scattered over the foliage.
  const bulbs = new Set<string>()
  const bulbCount = Math.round(foliageArea * 0.035)
  for (let n = 0; n < bulbCount; n++) bulbs.add(`${Math.floor(random() * cols * 1.5)},${Math.floor(random() * rows * 1.5)}`)
  const front = (y: number, dx: number): number => {
    for (let k = 0; k < tiers.length; k++) {
      const t = tiers[k]
      if (y < t.top || y > t.bottom) continue
      const f = (y - t.top) / (t.bottom - t.top)
      const hw = t.topHalf + (t.bottomHalf - t.topHalf) * Math.pow(f, 0.85)
      if (Math.abs(dx) <= hw + 0.8) return k
    }
    return -1
  }
  for (let j = 0; j < ch; j++) {
    const y = (j + 0.5) / 3
    const row = Math.floor(y)
    const hw = halfWidth[row] ?? 0
    for (let i = 0; i < cw; i++) {
      const k = j * cw + i
      draw[k] = Math.floor(random() * 256)
      variant[k] = Math.floor(random() * 4)
      const x = (i + 0.5) / 3
      const dx = x - mid
      if (hw === 0 || Math.abs(dx) > hw) continue
      const ti = front(y, dx)
      const t = tiers[Math.max(0, ti)]
      const f = Math.min(1, Math.max(0, (y - t.top) / (t.bottom - t.top)))
      const side = dx / Math.max(1, hw)
      // Chevron branches, as in a knitted or stitched tree: bands sloping down and out from the
      // centre, about three modules apart.
      const chevron = Math.sin(((y - 0.62 * Math.abs(dx)) / 3.1) * Math.PI * 2)
      let d = 0.7 - 0.3 * f + 0.08 * side + 0.16 * chevron + Math.sin(x * 0.37 - y * 0.61) * 0.03
      let feat: number = FEATURE.needle
      if (t.bottom - y < 0.95 && Math.abs(side) > 0.12) {
        d = 0.14
        feat = FEATURE.snow
      } else {
        const sw = swags[Math.max(0, ti)]
        const half = t.topHalf + (t.bottomHalf - t.topHalf) * 0.5
        const u = dx / Math.max(1, half)
        const curve = sw.y0 + sw.sag * (1 - u * u) + sw.tilt * dx
        if (Math.abs(u) < 1.1 && Math.abs(y - curve) < 0.55) {
          d = 0.1
          feat = FEATURE.garland
        } else if (bulbs.has(`${Math.floor(x * 1.5)},${Math.floor(y * 1.5)}`)) {
          d = 0.06
          feat = FEATURE.light
        }
      }
      darkness[k] = Math.round(Math.min(0.9, Math.max(0.06, d)) * 255)
      feature[k] = feat
    }
  }

  const star = { cx: mid, cy: tipY - 0.4, r: Math.max(3, 0.1 * S) }
  const trunkW = Math.max(5, Math.round(0.2 * S))
  const trunk = { x: mid - trunkW / 2, y: bottom, w: trunkW, h: trunkH }
  return { seed, cols, rows, region, codeX, codeY, lean, darkness, draw, feature, variant, ornaments, star, trunk, halfWidth }
}
