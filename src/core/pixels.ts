/** An RGBA image, the shape ImageData has; plain objects work too. */
export type Pixels = { data: Uint8ClampedArray; width: number; height: number }

export function blank(width: number, height: number): Pixels {
  return { data: new Uint8ClampedArray(width * height * 4), width, height }
}

/**
 * Shrinks by a whole factor, averaging each block, the way a camera sensor integrates light.
 * Separable: sums columns into a row buffer, then rows, so it's one pass over the source.
 */
export function shrink(src: Pixels, factor: number): Pixels {
  if (factor === 1) return src
  const w = Math.floor(src.width / factor)
  const h = Math.floor(src.height / factor)
  const out = blank(w, h)
  const s = src.data
  const d = out.data
  const acc = new Float32Array(w * 3)
  const inv = 1 / (factor * factor)
  const sw = src.width
  for (let y = 0; y < h; y++) {
    acc.fill(0)
    for (let j = 0; j < factor; j++) {
      let i = (y * factor + j) * sw * 4
      for (let x = 0; x < w; x++) {
        let r = 0, g = 0, b = 0
        for (let k = 0; k < factor; k++, i += 4) {
          r += s[i]
          g += s[i + 1]
          b += s[i + 2]
        }
        acc[x * 3] += r
        acc[x * 3 + 1] += g
        acc[x * 3 + 2] += b
      }
    }
    let o = y * w * 4
    for (let x = 0; x < w; x++, o += 4) {
      d[o] = acc[x * 3] * inv
      d[o + 1] = acc[x * 3 + 1] * inv
      d[o + 2] = acc[x * 3 + 2] * inv
      d[o + 3] = 255
    }
  }
  return out
}

/** Copies a rectangle out (clamped to the image). */
export function crop(src: Pixels, x0: number, y0: number, w: number, h: number): Pixels {
  x0 = Math.max(0, Math.floor(x0))
  y0 = Math.max(0, Math.floor(y0))
  w = Math.min(src.width - x0, Math.floor(w))
  h = Math.min(src.height - y0, Math.floor(h))
  const out = blank(w, h)
  for (let y = 0; y < h; y++) {
    out.data.set(src.data.subarray(((y0 + y) * src.width + x0) * 4, ((y0 + y) * src.width + x0 + w) * 4), y * w * 4)
  }
  return out
}

/** Box blur radii whose three passes approximate a Gaussian of `sigma` (Kovesi's method). */
function boxes(sigma: number): number[] {
  const n = 3
  const ideal = Math.sqrt((12 * sigma * sigma) / n + 1)
  let wl = Math.floor(ideal)
  if (wl % 2 === 0) wl--
  const wu = wl + 2
  const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4))
  return Array.from({ length: n }, (_, i) => ((i < m ? wl : wu) - 1) / 2)
}

/**
 * One box pass along rows or columns; the window is clamped at the edges (edge pixels repeat).
 * Split into edge and interior loops so the interior runs without bounds checks: this is the
 * stress test's hottest loop.
 */
function boxPass(src: Float32Array, dst: Float32Array, w: number, h: number, r: number, horizontal: boolean): void {
  const len = horizontal ? w : h
  const lines = horizontal ? h : w
  const step = horizontal ? 1 : w
  const inv = 1 / (2 * r + 1)
  if (len <= 2 * r + 1) {
    for (let l = 0; l < lines; l++) {
      const base = horizontal ? l * w : l
      const at = (k: number) => src[base + (k < 0 ? 0 : k >= len ? len - 1 : k) * step]
      let acc = 0
      for (let k = -r; k < r; k++) acc += at(k)
      for (let i = 0; i < len; i++) {
        acc += at(i + r)
        dst[base + i * step] = acc * inv
        acc -= at(i - r)
      }
    }
    return
  }
  for (let l = 0; l < lines; l++) {
    const base = horizontal ? l * w : l
    const first = src[base]
    const last = src[base + (len - 1) * step]
    // Output i averages i − r … i + r, edge pixels repeating. Each step adds the pixel entering
    // the window and drops the one leaving it; the three loops differ only in which of those is
    // clamped to an edge.
    let acc = r * first
    for (let k = 0; k <= r; k++) acc += src[base + k * step]
    dst[base] = acc * inv
    let i = 1
    for (; i <= r; i++) {
      acc += src[base + (i + r) * step] - first
      dst[base + i * step] = acc * inv
    }
    let add = base + (i + r) * step
    let sub = base + (i - r - 1) * step
    let out = base + i * step
    for (; i < len - r; i++, add += step, sub += step, out += step) {
      acc += src[add] - src[sub]
      dst[out] = acc * inv
    }
    for (; i < len; i++, sub += step, out += step) {
      acc += last - src[sub]
      dst[out] = acc * inv
    }
  }
}

/** Gaussian blur (three box passes each way), per channel. */
export function blur(src: Pixels, sigma: number): Pixels {
  if (sigma <= 0) return src
  const { width: w, height: h } = src
  const out = blank(w, h)
  const a = new Float32Array(w * h)
  const b = new Float32Array(w * h)
  const radii = boxes(sigma)
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < w * h; i++) a[i] = src.data[i * 4 + c]
    for (const r of radii) {
      if (r < 1) continue
      boxPass(a, b, w, h, r, true)
      boxPass(b, a, w, h, r, false)
    }
    for (let i = 0; i < w * h; i++) out.data[i * 4 + c] = a[i]
  }
  for (let i = 0; i < w * h; i++) out.data[i * 4 + 3] = 255
  return out
}

/** Adds a share of full scale to every channel: +0.2 is 20% brighter, −0.2 is 20% darker. */
export function brightness(src: Pixels, shift: number): Pixels {
  const out = blank(src.width, src.height)
  const add = shift * 255
  for (let i = 0; i < src.data.length; i += 4) {
    out.data[i] = src.data[i] + add
    out.data[i + 1] = src.data[i + 1] + add
    out.data[i + 2] = src.data[i + 2] + add
    out.data[i + 3] = 255
  }
  return out
}

/**
 * Printer dot gain: ink spreads, so mid-tones print darker while paper white and solid ink stay
 * put. Modelled as a gamma on each channel.
 */
export function dotGain(src: Pixels, gamma = 1.6): Pixels {
  const lut = new Uint8ClampedArray(256)
  for (let v = 0; v < 256; v++) lut[v] = 255 * Math.pow(v / 255, gamma)
  const out = blank(src.width, src.height)
  for (let i = 0; i < src.data.length; i += 4) {
    out.data[i] = lut[src.data[i]]
    out.data[i + 1] = lut[src.data[i + 1]]
    out.data[i + 2] = lut[src.data[i + 2]]
    out.data[i + 3] = 255
  }
  return out
}

/**
 * The picture turned `degrees` about its vertical axis and seen through a pinhole from a
 * distance of 1.8 widths, as a phone held off to one side sees it. Bilinear sampling, paper
 * coloured background where the picture no longer covers the frame.
 */
export function tilt(src: Pixels, degrees: number, background: [number, number, number]): Pixels {
  const { width: w, height: h } = src
  const out = blank(w, h)
  const t = (degrees * Math.PI) / 180
  const f = 1.8 * w
  const cos = Math.cos(t), sin = Math.sin(t)
  const cx = w / 2, cy = h / 2
  const s = src.data
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Ray through the output pixel, intersected with the turned plane.
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const u = (f * dx) / (f * cos - dx * sin)
      const z = (u * sin) / f
      const v = dy * (1 + z)
      const sx = u + cx - 0.5
      const sy = v + cy - 0.5
      const o = (y * w + x) * 4
      if (sx < 0 || sy < 0 || sx > w - 1 || sy > h - 1) {
        out.data[o] = background[0]
        out.data[o + 1] = background[1]
        out.data[o + 2] = background[2]
        out.data[o + 3] = 255
        continue
      }
      const x0 = Math.floor(sx), y0 = Math.floor(sy)
      const fx = sx - x0, fy = sy - y0
      const i00 = (y0 * w + x0) * 4
      const i10 = i00 + (x0 + 1 < w ? 4 : 0)
      const i01 = i00 + (y0 + 1 < h ? w * 4 : 0)
      const i11 = i01 + (x0 + 1 < w ? 4 : 0)
      for (let c = 0; c < 3; c++) {
        const top = s[i00 + c] + (s[i10 + c] - s[i00 + c]) * fx
        const bot = s[i01 + c] + (s[i11 + c] - s[i01 + c]) * fx
        out.data[o + c] = top + (bot - top) * fy
      }
      out.data[o + 3] = 255
    }
  }
  return out
}
