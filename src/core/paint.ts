import type { Painter } from "./render"

/** The 2D context calls the painter needs; satisfied by canvas, OffscreenCanvas and @napi-rs/canvas. */
export type Context2D = {
  fillStyle: unknown
  fillRect(x: number, y: number, w: number, h: number): void
  beginPath(): void
  arc(x: number, y: number, r: number, a0: number, a1: number): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  closePath(): void
  fill(): void
}

/**
 * Paints onto a 2D canvas at `scale` pixels per module, with module (ox, oy) at the canvas
 * origin. Rectangles snap to whole pixels so neighbouring cells share edges exactly: no seams of
 * paper showing through, which would read as a light grid to a scanner.
 */
export function canvasPainter(ctx: Context2D, scale: number, ox = 0, oy = 0): Painter {
  let last = ""
  const fill = (c: string) => {
    if (c !== last) {
      ctx.fillStyle = c
      last = c
    }
  }
  return {
    rect(x, y, w, h, c) {
      const x0 = Math.round((x - ox) * scale)
      const y0 = Math.round((y - oy) * scale)
      const x1 = Math.round((x + w - ox) * scale)
      const y1 = Math.round((y + h - oy) * scale)
      if (x1 <= x0 || y1 <= y0) return
      fill(c)
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
    },
    circle(cx, cy, r, c) {
      fill(c)
      ctx.beginPath()
      ctx.arc((cx - ox) * scale, (cy - oy) * scale, r * scale, 0, Math.PI * 2)
      ctx.fill()
    },
    polygon(pts, c) {
      fill(c)
      ctx.beginPath()
      ctx.moveTo((pts[0] - ox) * scale, (pts[1] - oy) * scale)
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo((pts[i] - ox) * scale, (pts[i + 1] - oy) * scale)
      ctx.closePath()
      ctx.fill()
    },
  }
}

const n = (v: number) => Math.round(v * 1000) / 1000

type Box = [number, number, number, number]

/** Merges boxes that touch end to end along a row (same top and height), then writes them as one path. */
function pathOf(boxes: Box[]): string {
  boxes.sort((a, b) => a[1] - b[1] || a[3] - b[3] || a[0] - b[0])
  const merged: Box[] = []
  for (const b of boxes) {
    const last = merged[merged.length - 1]
    if (last && Math.abs(last[1] - b[1]) < 1e-6 && Math.abs(last[3] - b[3]) < 1e-6 && Math.abs(last[0] + last[2] - b[0]) < 1e-6) last[2] += b[2]
    else merged.push([...b])
  }
  return merged.map(([x, y, w, h]) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`).join("")
}

/** Collects the same drawing as SVG: one path per colour for the cells, crisp-edged so they don't seam. */
export function svgPainter(): Painter & { toString(x: number, y: number, w: number, h: number, px: number): string } {
  const order: string[] = []
  const boxes = new Map<string, Box[]>()
  const shapes: string[] = []
  // Cells go into per-colour paths; once a circle or polygon is drawn, later rects must stay above it.
  let layer = 0
  return {
    rect(x, y, w, h, c) {
      const k = `${layer}|${c}`
      let list = boxes.get(k)
      if (!list) {
        boxes.set(k, (list = []))
        order.push(k)
      }
      list.push([x, y, w, h])
    },
    circle(cx, cy, r, c) {
      layer++
      order.push(`shape:${shapes.length}`)
      shapes.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${c}"/>`)
    },
    polygon(pts, c) {
      layer++
      order.push(`shape:${shapes.length}`)
      shapes.push(`<polygon points="${pts.map(n).join(" ")}" fill="${c}"/>`)
    },
    toString(x, y, w, h, px) {
      const body = order
        .map((k) => {
          if (k.startsWith("shape:")) return shapes[Number(k.slice(6))]
          return `<path fill="${k.split("|")[1]}" shape-rendering="crispEdges" d="${pathOf(boxes.get(k)!)}"/>`
        })
        .join("")
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x)} ${n(y)} ${n(w)} ${n(h)}" width="${Math.round(w * px)}" height="${Math.round(h * px)}">${body}</svg>`
    },
  }
}
