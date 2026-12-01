import type { Surface } from "../core/base"

type Canvas2D = OffscreenCanvas | HTMLCanvasElement

export function makeCanvas(w: number, h: number): Canvas2D {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h)
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  return c
}

export function surface(w: number, h: number): Surface {
  const ctx = makeCanvas(w, h).getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D
  return { ctx: ctx as unknown as Surface["ctx"] }
}

export function toBlob(c: Canvas2D, type: string, quality?: number): Promise<Blob> {
  if ("convertToBlob" in c) return c.convertToBlob({ type, quality })
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), type, quality))
}
