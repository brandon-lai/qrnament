import { describe, expect, it } from "vitest"
import { blank, blur, shrink } from "../pixels"

const flat = (w: number, h: number, v: number) => {
  const p = blank(w, h)
  for (let i = 0; i < p.data.length; i += 4) p.data.set([v, v, v, 255], i)
  return p
}

describe("blur", () => {
  it("leaves a flat image unchanged, whatever its brightness", () => {
    // The first version counted the line's first pixel twice, which only showed on a light edge.
    for (const v of [0, 128, 243]) {
      const out = blur(flat(40, 30, v), 3)
      expect(Math.max(...out.data.filter((_, i) => i % 4 === 0))).toBeLessThanOrEqual(v + 1)
      expect(Math.min(...out.data.filter((_, i) => i % 4 === 0))).toBeGreaterThanOrEqual(v - 1)
    }
  })

  it("keeps the mean of a pattern", () => {
    const img = blank(64, 64)
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) img.data.set((x >> 2) % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255], (y * 64 + x) * 4)
    const mean = (p: typeof img) => p.data.reduce((a, v, i) => (i % 4 === 0 ? a + v : a), 0) / (p.width * p.height)
    expect(Math.abs(mean(blur(img, 2)) - mean(img))).toBeLessThan(2)
  })
})

describe("shrink", () => {
  it("averages each block", () => {
    const img = blank(4, 2)
    img.data.set([0, 0, 0, 255, 200, 200, 200, 255, 100, 100, 100, 255, 100, 100, 100, 255], 0)
    img.data.set([0, 0, 0, 255, 200, 200, 200, 255, 100, 100, 100, 255, 100, 100, 100, 255], 16)
    const out = shrink(img, 2)
    expect([out.width, out.height]).toEqual([2, 1])
    expect([out.data[0], out.data[4]]).toEqual([100, 100])
  })
})

describe("blur, against a direct box filter", () => {
  it("matches a naive clamped box blur at every pixel, interior and edges", async () => {
    const { blank, blur } = await import("../pixels")
    const w = 37, h = 23
    const img = blank(w, h)
    let seed = 7
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 255
    for (let i = 0; i < w * h; i++) img.data.set([rnd(), rnd(), rnd(), 255], i * 4)
    // sigma 1 → three box passes of radius 1 each way (Kovesi): compare with a naive version.
    const naive = (src: Float32Array, r: number, horizontal: boolean) => {
      const out = new Float32Array(src.length)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let acc = 0
          for (let k = -r; k <= r; k++) {
            const xx = horizontal ? Math.min(w - 1, Math.max(0, x + k)) : x
            const yy = horizontal ? y : Math.min(h - 1, Math.max(0, y + k))
            acc += src[yy * w + xx]
          }
          out[y * w + x] = acc / (2 * r + 1)
        }
      return out
    }
    const got = blur(img, 1.2)
    let chan = new Float32Array(w * h)
    for (let i = 0; i < w * h; i++) chan[i] = img.data[i * 4]
    const n = 3, sigma = 1.2
    const ideal = Math.sqrt((12 * sigma * sigma) / n + 1)
    let wl = Math.floor(ideal)
    if (wl % 2 === 0) wl--
    const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4))
    for (let k = 0; k < n; k++) {
      const r = ((k < m ? wl : wl + 2) - 1) / 2
      if (r < 1) continue
      chan = naive(naive(chan, r, true), r, false)
    }
    for (let i = 0; i < w * h; i++) expect(Math.abs(got.data[i * 4] - chan[i])).toBeLessThanOrEqual(1)
  })
})
