// Renders the site's own images from the real engine: the OG card (a tree that scans to the site),
// the apple-touch-icon and the favicon. Run: npx tsx scripts/assets.ts
import { createCanvas, GlobalFonts } from "@napi-rs/canvas"
import { writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { frame, renderBase } from "../src/core/base"
import { encode } from "../src/core/encode"
import { layout } from "../src/core/layout"
import { canvasPainter } from "../src/core/paint"
import { PALETTE } from "../src/core/palette"
import { drawOrnament, drawTree } from "../src/core/render"
import { stress } from "../src/core/stress"
import { paramsAt, tune } from "../src/core/tune"
import { jpeg, jsqr, surface, zxing } from "./node-env"

const require = createRequire(import.meta.url)
GlobalFonts.registerFromPath(require.resolve("@fontsource/jersey-15-charted/files/jersey-15-charted-latin-400-normal.woff2"), "Jersey 15 Charted")
GlobalFonts.registerFromPath(require.resolve("@fontsource-variable/jost/files/jost-latin-wght-normal.woff2"), "Jost")

const SITE = "https://qrnament.vercel.app"
const INK = "#0e1d17" // pine-950
const TEXT = "#222a24" // linen-900
const BG = "#f4f8f4" // linen-50

async function main() {
  // A real tree for the card: it scans to the site, tuned like any other. The best of six seeds,
  // so the card shows a well-hidden one.
  const code = encode(SITE)
  let best: { lay: ReturnType<typeof layout>; strength: number } | null = null
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const lay = layout(code, seed)
    const r = await tune([seed], 4, async (_s, strengths) =>
      Promise.all(strengths.map(async (s) => ({ pass: (await stress(renderBase(code, lay, paramsAt(s), surface), SITE, [zxing, jsqr], jpeg)).pass }))),
    )
    if (r.ok && (!best || r.strength < best.strength)) best = { lay, strength: r.strength }
  }
  if (!best) throw new Error("no tree for the OG card")
  const lay = best.lay
  const params = paramsAt(best.strength)

  // OG: 1200 × 630, tree on the right on its paper, the wordmark and one line on the left.
  const W = 1200, H = 630
  const og = createCanvas(W, H)
  const ctx = og.getContext("2d")
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, W, H)
  const f = frame(lay, 590)
  const tx = W - f.width - 70, ty = (H - f.height) / 2
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(tx, ty, f.width, f.height, 22)
  ctx.clip()
  ctx.translate(tx, ty)
  drawTree(lay, params, canvasPainter(ctx as never, f.px, -f.margin, -f.margin), { bounds: f.bounds })
  ctx.restore()
  ctx.fillStyle = INK
  ctx.font = "132px 'Jersey 15 Charted'"
  ctx.fillText("Qrnament", 72, 300)
  ctx.fillStyle = TEXT
  ctx.font = "500 38px Jost"
  ctx.fillText("Hide a link in a Christmas", 76, 372)
  ctx.fillText("tree that phones can scan.", 76, 420)
  writeFileSync("public/og.png", og.toBuffer("image/png"))
  const ogCheck = ctx.getImageData(0, 0, W, H) as never
  console.log("og tree scans (zxing):", (await zxing.read(ogCheck)) === SITE, "strength", best.strength)

  // Icons: one finder bauble on the tree's paper. The favicon is SVG; the touch icon PNG.
  const icon = (size: number) => {
    const c = createCanvas(size, size)
    const g = c.getContext("2d")
    const u = size / 10
    g.fillStyle = PALETTE.paper
    g.fillRect(0, 0, size, size)
    const painter = canvasPainter(g as never, u, 0, 0)
    painter.rect(0, 0, 10, 10, PALETTE.needleDark[1])
    drawOrnament({ cx: 5, cy: 5.25, r: 3.5, role: "finder", hue: 0, variant: 0 }, painter)
    return c
  }
  writeFileSync("public/apple-touch-icon.png", icon(180).toBuffer("image/png"))
  const [dark, light, sheen] = PALETTE.ornaments[0]
  const se = (r: number) => {
    const pts: string[] = []
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
      pts.push(`${(16 + r * Math.sign(ca) * Math.abs(ca) ** (2 / 14)).toFixed(2)},${(16.8 + r * Math.sign(sa) * Math.abs(sa) ** (2 / 14)).toFixed(2)}`)
    }
    return pts.join(" ")
  }
  writeFileSync(
    "public/favicon.svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${PALETTE.needleDark[1]}"/><rect x="12.6" y="3.4" width="6.8" height="2.6" rx="0.6" fill="${PALETTE.star[1]}"/><polygon points="${se(12)}" fill="${dark}"/><polygon points="${se(8.6)}" fill="${light}"/><polygon points="${se(5.2)}" fill="${dark}"/><circle cx="9.5" cy="12.4" r="1" fill="${sheen}"/></svg>\n`,
  )
}
main()
