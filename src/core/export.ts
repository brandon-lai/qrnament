import type { Layout } from "./layout"
import { frame } from "./base"
import { canvasPainter, svgPainter, type Context2D } from "./paint"
import { drawTree, type Params } from "./render"

/** Long side of the PNG download. iOS Safari caps a canvas at 16.7 million pixels, which this stays under. */
export const PNG_LONG_SIDE = 4096

/** Draws the tree into a 2D context sized for `longSide`. */
export function paint(ctx: Context2D, lay: Layout, p: Params, longSide: number): { width: number; height: number } {
  const f = frame(lay, longSide)
  drawTree(lay, p, canvasPainter(ctx, f.px, -f.margin, -f.margin), { bounds: f.bounds })
  return { width: f.width, height: f.height }
}

/** The tree as an SVG document: the same drawing calls, with cells merged into one path per colour. */
export function toSvg(lay: Layout, p: Params): string {
  const f = frame(lay)
  const out = svgPainter()
  drawTree(lay, p, out, { bounds: f.bounds })
  const b = f.bounds
  return out.toString(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 24)
}
