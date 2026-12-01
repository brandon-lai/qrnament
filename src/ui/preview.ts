import { frame } from "../core/base"
import type { Code } from "../core/encode"
import { REGION, type Layout } from "../core/layout"
import { canvasPainter, type Context2D } from "../core/paint"
import { PALETTE } from "../core/palette"
import { drawTree, type Painter, type Params } from "../core/render"

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches
const SVG = "http://www.w3.org/2000/svg"
/** The stitching reveal: rows fill from the trunk up to the star. The page's one authored moment. */
const STITCH_MS = 720

/** Unstitched chart: every cell of the tree's grid, empty, plus the star and trunk outlines. */
function drawChart(lay: Layout, out: Painter): void {
  const { cols, rows } = lay
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) if (lay.region[y * cols + x] !== REGION.outside) out.rect(x + 0.08, y + 0.08, 0.84, 0.84, PALETTE.chart)
  const { cx, cy, r } = lay.star
  const pts: number[] = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 === 0 ? r : r * 0.45
    pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  out.polygon(pts, PALETTE.chartStar)
  const t = lay.trunk
  for (let y = 0; y < t.h; y++) for (let x = 0; x < Math.floor(t.w); x++) out.rect(t.x + x + 0.08, t.y + y + 0.08, 0.84, 0.84, PALETTE.chart)
}

type Shown = { lay: Layout; params: Params | null; code: Code | null }

/** The tree's canvas, the stitching reveal and the "Reveal code" overlay. */
export class Preview {
  private shown: Shown | null = null
  private anim = 0
  private revealOn = false

  private readonly frameEl: HTMLElement
  private readonly canvas: HTMLCanvasElement
  private readonly overlay: SVGSVGElement

  constructor(frameEl: HTMLElement, canvas: HTMLCanvasElement, overlay: SVGSVGElement) {
    this.frameEl = frameEl
    this.canvas = canvas
    this.overlay = overlay
    new ResizeObserver(() => this.redraw()).observe(frameEl)
  }

  /** The chart a tree will be stitched into, before there is one. */
  showEmpty(lay: Layout): void {
    this.shown = { lay, params: null, code: null }
    this.fit(lay)
    this.paintNow()
    this.buildOverlay()
  }

  /** Shows a finished tree, stitched in from the bottom (or faded in, under reduced motion). */
  show(lay: Layout, params: Params, code: Code): void {
    cancelAnimationFrame(this.anim)
    const sameShape = this.shown && this.shown.lay.cols === lay.cols && this.shown.lay.rows === lay.rows
    this.shown = { lay, params, code }
    const f = this.fit(lay)
    const ctx = this.ctx()
    if (!sameShape) {
      // A different size of tree: lay its empty chart down first, then stitch over it.
      ctx.clearRect(0, 0, f.width, f.height)
      this.paintInto(ctx, { lay, params: null, code: null }, f)
    }
    this.buildOverlay()
    const off = document.createElement("canvas")
    off.width = f.width
    off.height = f.height
    this.paintInto(off.getContext("2d")!, this.shown, f)
    if (reduced()) {
      ctx.drawImage(off, 0, 0)
      this.canvas.style.opacity = "0"
      void this.canvas.offsetWidth
      this.canvas.style.opacity = ""
      return
    }
    const rows = lay.rows + 2 * f.margin
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / STITCH_MS)
      const shown = (1 - Math.pow(1 - t, 3)) * rows
      const full = Math.floor(shown)
      const y = Math.max(0, Math.round(f.height - full * f.px))
      if (f.height - y > 0) ctx.drawImage(off, 0, y, f.width, f.height - y, 0, y, f.width, f.height - y)
      // The row being stitched fills left to right.
      const w = Math.round((shown - full) * f.width)
      const y0 = Math.max(0, Math.round(f.height - (full + 1) * f.px))
      if (w > 0 && y - y0 > 0) ctx.drawImage(off, 0, y0, w, y - y0, 0, y0, w, y - y0)
      if (t < 1) this.anim = requestAnimationFrame(step)
      else ctx.drawImage(off, 0, 0)
    }
    this.anim = requestAnimationFrame(step)
  }

  setBusy(on: boolean): void {
    if (on) this.frameEl.dataset.busy = ""
    else delete this.frameEl.dataset.busy
  }

  setReveal(on: boolean): void {
    this.revealOn = on
    this.overlay.classList.toggle("on", on && !!this.shown?.code)
  }

  /** Sets the frame's shape to the tree's and sizes the canvas to its pixels. */
  private fit(lay: Layout) {
    const unit = frame(lay, 1000)
    this.frameEl.style.setProperty("--ar", (unit.width / unit.height).toFixed(4))
    const r = this.frameEl.getBoundingClientRect()
    const dpr = Math.min(3, window.devicePixelRatio || 1)
    const f = frame(lay, Math.max(64, Math.round(Math.max(r.width, r.height) * dpr)))
    if (this.canvas.width !== f.width || this.canvas.height !== f.height) {
      this.canvas.width = f.width
      this.canvas.height = f.height
    }
    return f
  }

  private ctx(): CanvasRenderingContext2D {
    return this.canvas.getContext("2d")!
  }

  private paintInto(ctx: CanvasRenderingContext2D, s: Shown, f: ReturnType<typeof frame>): void {
    const painter = canvasPainter(ctx as unknown as Context2D, f.px, -f.margin, -f.margin)
    if (s.params) drawTree(s.lay, s.params, painter, { bounds: f.bounds })
    else {
      painter.rect(f.bounds.x0, f.bounds.y0, f.bounds.x1 - f.bounds.x0, f.bounds.y1 - f.bounds.y0, PALETTE.paper)
      drawChart(s.lay, painter)
    }
  }

  private paintNow(): void {
    if (!this.shown) return
    const f = this.fit(this.shown.lay)
    this.paintInto(this.ctx(), this.shown, f)
  }

  /** On resize: redraw at the new size, unless the canvas already has it (as when a reveal starts). */
  private redraw(): void {
    if (!this.shown) return
    const before = [this.canvas.width, this.canvas.height]
    const f = this.fit(this.shown.lay)
    if (before[0] === f.width && before[1] === f.height) {
      this.buildOverlay()
      return
    }
    cancelAnimationFrame(this.anim)
    this.paintInto(this.ctx(), this.shown, f)
    this.buildOverlay()
  }

  /** The overlay, in module units: a veil over everything but the code, the code's outline, and rings on its markers. */
  private buildOverlay(): void {
    const o = this.overlay
    o.replaceChildren()
    const s = this.shown
    if (!s?.code) {
      o.classList.remove("on")
      return
    }
    const { lay, code } = s
    const f = frame(lay, 1000)
    const b = f.bounds
    o.setAttribute("viewBox", `${b.x0} ${b.y0} ${b.x1 - b.x0} ${b.y1 - b.y0}`)
    // Stroke widths in module units, so they're 2.5 and 5 CSS pixels whatever the size.
    const cssPerModule = this.frameEl.getBoundingClientRect().height / (b.y1 - b.y0) || 8
    const line = 2.5 / cssPerModule
    const N = code.size
    const el = (tag: string, attrs: Record<string, string | number>) => {
      const e = document.createElementNS(SVG, tag)
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v))
      o.append(e)
      return e
    }
    el("path", {
      class: "reveal-mask",
      "fill-rule": "evenodd",
      d: `M${b.x0} ${b.y0}H${b.x1}V${b.y1}H${b.x0}Z M${lay.codeX} ${lay.codeY}h${N}v${N}h${-N}Z`,
    })
    const shapes: [string, Record<string, number>][] = [["rect", { x: lay.codeX, y: lay.codeY, width: N, height: N, rx: 0.4 }]]
    for (const orn of lay.ornaments) {
      if (orn.role === "finder" || orn.role === "align") shapes.push(["circle", { cx: orn.cx, cy: orn.cy, r: orn.r * 1.414 + 0.5 }])
    }
    for (const [tag, attrs] of shapes) el(tag, { ...attrs, class: "reveal-under", "stroke-width": line * 2.6 })
    for (const [tag, attrs] of shapes) el(tag, { ...attrs, class: "reveal-line", "stroke-width": line, pathLength: 1 })
    o.classList.toggle("on", this.revealOn)
  }
}
