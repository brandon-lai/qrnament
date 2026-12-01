// Writes one tuned tree as SVG and PNG, for checking the SVG export renders the same and scans.
import { writeFileSync } from "node:fs"
import { renderBase } from "../src/core/base"
import { encode } from "../src/core/encode"
import { toSvg } from "../src/core/export"
import { layout } from "../src/core/layout"
import { stress } from "../src/core/stress"
import { paramsAt, tune } from "../src/core/tune"
import { jpeg, jsqr, savePng, surface, zxing } from "./node-env"

const link = process.env.LINK ?? "https://example.com/party"
async function main() {
  const code = encode(link)
  const cache = new Map<number, ReturnType<typeof layout>>()
  const r = await tune([5, 6, 7], 4, async (seed, ss) => {
    const lay = cache.get(seed) ?? layout(code, seed)
    cache.set(seed, lay)
    return Promise.all(ss.map(async (s) => ({ pass: (await stress(renderBase(code, lay, paramsAt(s), surface), link, [zxing, jsqr], jpeg)).pass })))
  })
  if (!r.ok) throw new Error("tune failed")
  const lay = cache.get(r.seed)!
  const svg = toSvg(lay, paramsAt(r.strength))
  writeFileSync("/tmp/qr-export.svg", svg)
  await savePng(renderBase(code, lay, paramsAt(r.strength), surface).full, "/tmp/qr-export-canvas.png")
  console.log(JSON.stringify({ strength: r.strength, svgKB: Math.round(svg.length / 1024), paths: (svg.match(/<path/g) ?? []).length, shapes: (svg.match(/<(circle|polygon)/g) ?? []).length }))
}
main()
