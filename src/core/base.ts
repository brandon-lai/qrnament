import type { Code } from "./encode"
import type { Layout } from "./layout"
import { RING } from "./layout"
import { canvasPainter, type Context2D } from "./paint"
import { hex, PALETTE } from "./palette"
import { drawTree, type DrawOptions, type Params } from "./render"
import type { Base, Pixels } from "./stress"

/** The long side of the 100% picture, and of the PNG download's minimum. */
export const LONG_SIDE = 2048

/** A 2D canvas the renderer can draw into and read back. */
export type Surface = { ctx: Context2D & { getImageData(x: number, y: number, w: number, h: number): Pixels } }

/** Size of the picture: the tree plus one module of paper all round. */
export function frame(lay: Layout, longSide = LONG_SIDE): { px: number; width: number; height: number; margin: number; bounds: { x0: number; y0: number; x1: number; y1: number } } {
  const margin = 1
  const px = longSide / (Math.max(lay.cols, lay.rows) + 2 * margin)
  return {
    px,
    margin,
    width: Math.round((lay.cols + 2 * margin) * px),
    height: Math.round((lay.rows + 2 * margin) * px),
    bounds: { x0: -margin, y0: -margin, x1: lay.cols + margin, y1: lay.rows + margin },
  }
}

/** Renders the 100% picture the stress test starts from. */
export function renderBase(code: Code, lay: Layout, p: Params, surface: (w: number, h: number) => Surface, opts: DrawOptions = {}): Base {
  const f = frame(lay)
  const s = surface(f.width, f.height)
  drawTree(lay, p, canvasPainter(s.ctx, f.px, -f.margin, -f.margin), { bounds: f.bounds, ...opts })
  const full = s.ctx.getImageData(0, 0, f.width, f.height)
  const m = RING + 2
  const close = {
    x: (lay.codeX - m + f.margin) * f.px,
    y: (lay.codeY - m + f.margin) * f.px,
    w: (code.size + 2 * m) * f.px,
    h: (code.size + 2 * m) * f.px,
  }
  return { full, close, px: f.px, paper: hex(PALETTE.paper) }
}
