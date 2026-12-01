import type { Code } from "./encode"
import { RING, type Layout } from "./layout"
import { blur, shrink, type Pixels } from "./pixels"
import { haloOf } from "./render"

/** Pixels per module the eye resolves at a glance: about a phone screen at reading distance. */
const GLANCE = 4

export type Visibility = {
  /** Mean brightness difference, code against its decoy ring, % of full scale. */
  brightness: number
  /** Texture (local contrast) difference, % of full scale. */
  texture: number
  /** The sum: lower hides better. A proxy only; people are the real test. */
  score: number
}

/**
 * The PRD's proxy for "can a person see the code": blur the picture to viewing distance, then
 * compare brightness and texture between the code and the ring of decoys round it. Ornaments
 * and their rims are left out of both, since they're the same on both sides by design.
 */
export function visibility(full: Pixels, px: number, margin: number, code: Code, lay: Layout): Visibility {
  const factor = Math.max(1, Math.round(px / GLANCE))
  const img = blur(shrink(full, factor), 0.6)
  const scale = px / factor
  const w = img.width, h = img.height
  const L = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) L[i] = 0.299 * img.data[i * 4] + 0.587 * img.data[i * 4 + 1] + 0.114 * img.data[i * 4 + 2]
  // Local contrast: standard deviation in a window one module and a half across.
  const r = Math.max(1, Math.round(scale * 0.75))
  const sd = new Float32Array(w * h)
  for (let y = r; y < h - r; y++) {
    for (let x = r; x < w - r; x++) {
      let s = 0, s2 = 0, n = 0
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          const v = L[(y + j) * w + x + i]
          s += v
          s2 += v * v
          n++
        }
      const m = s / n
      sd[y * w + x] = Math.sqrt(Math.max(0, s2 / n - m * m))
    }
  }
  const N = code.size
  const inCode = (mx: number, my: number) => mx >= lay.codeX && my >= lay.codeY && mx < lay.codeX + N && my < lay.codeY + N
  const inRing = (mx: number, my: number) =>
    !inCode(mx, my) && mx >= lay.codeX - RING && my >= lay.codeY - RING && mx < lay.codeX + N + RING && my < lay.codeY + N + RING
  const covered = (mx: number, my: number) =>
    lay.ornaments.some((o) => Math.hypot(mx - o.cx, my - o.cy) < Math.max(o.r, haloOf(o)) + 0.75)
  const acc = { code: [0, 0, 0], ring: [0, 0, 0] }
  for (let y = r; y < h - r; y++) {
    for (let x = r; x < w - r; x++) {
      const mx = x / scale - margin, my = y / scale - margin
      const which = inCode(mx, my) ? acc.code : inRing(mx, my) ? acc.ring : null
      if (!which || covered(mx, my)) continue
      which[0] += L[y * w + x]
      which[1] += sd[y * w + x]
      which[2]++
    }
  }
  const brightness = (Math.abs(acc.code[0] / acc.code[2] - acc.ring[0] / acc.ring[2]) / 255) * 100
  const texture = (Math.abs(acc.code[1] / acc.code[2] - acc.ring[1] / acc.ring[2]) / 255) * 100
  return { brightness, texture, score: brightness + texture }
}
