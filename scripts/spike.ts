// M1 spike: one hard-coded link, one static PNG per parameter set, written to /tmp/qrspike.
import { createCanvas } from "@napi-rs/canvas"
import { mkdirSync, writeFileSync } from "node:fs"
import { encode } from "../src/core/encode"
import { layout } from "../src/core/layout"
import { canvasPainter } from "../src/core/paint"
import { drawTree, type Params } from "../src/core/render"

const LINK = process.env.LINK ?? "https://example.com/party"
const SEED = Number(process.env.SEED ?? 7)
const PX = Number(process.env.PX ?? 24)
const OUT = process.env.OUT ?? "/tmp/qrspike"
mkdirSync(OUT, { recursive: true })

const code = encode(LINK)
const lay = layout(code, SEED)
console.log(JSON.stringify({ version: code.version, size: code.size, cols: lay.cols, rows: lay.rows, ornaments: lay.ornaments.length }))

const sets: Record<string, Params> = JSON.parse(process.env.SETS ?? "null") ?? {
  hidden: { centerContrast: 0.3, centerSize: 0.34, decoyTone: 0.8, outerContrast: 1, lean: 0 },
  mid: { centerContrast: 0.6, centerSize: 0.42, decoyTone: 0.9, outerContrast: 0.9, lean: 0.3 },
  robust: { centerContrast: 1, centerSize: 0.55, decoyTone: 1, outerContrast: 0.75, lean: 0.6 },
}
for (const [name, p] of Object.entries(sets)) {
  const m = 1
  const w = (lay.cols + 2 * m) * PX
  const h = (lay.rows + 2 * m) * PX
  const canvas = createCanvas(w, h)
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = "#f4f0e6"
  ctx.fillRect(0, 0, w, h)
  drawTree(lay, p, canvasPainter(ctx as never, PX, -m, -m), { shape: process.env.SHAPE ? Number(process.env.SHAPE) : undefined, plain: !!process.env.PLAIN })
  writeFileSync(`${OUT}/${name}.png`, canvas.toBuffer("image/png"))
}
