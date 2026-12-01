// Writes every stress case image for one link/seed/strength, and times each case and decoder.
import { mkdirSync } from "node:fs"
import { renderBase } from "../src/core/base"
import { encode } from "../src/core/encode"
import { layout } from "../src/core/layout"
import { CASES, PRINT_CASE } from "../src/core/stress"
import { shrink } from "../src/core/pixels"
import { paramsAt } from "../src/core/tune"
import { jpeg, jsqr, savePng, surface, zxing } from "./node-env"

const link = process.env.LINK ?? "https://example.com/party"
const seed = Number(process.env.SEED ?? 1)
const s = Number(process.env.STRENGTH ?? 0.2)
const out = process.env.OUT ?? "/tmp/qrcases"
async function main() {
  mkdirSync(out, { recursive: true })
  const code = encode(link)
  const lay = layout(code, seed)
  let t = performance.now()
  const base = renderBase(code, lay, paramsAt(s), surface, { shape: process.env.SHAPE ? Number(process.env.SHAPE) : undefined })
  console.log("render", Math.round(performance.now() - t), "ms", base.full.width, "x", base.full.height)
  await savePng(base.full, `${out}/full.png`)
  let half: ReturnType<typeof shrink> | null = null, quarter: ReturnType<typeof shrink> | null = null
  const tools = { jpeg, half: () => (half ??= shrink(base.full, 2)), quarter: () => (quarter ??= shrink(tools.half(), 2)) }
  for (const c of [...CASES, PRINT_CASE]) {
    t = performance.now()
    const img = await c.make(base, tools)
    const tm = performance.now() - t
    t = performance.now()
    const z = (await zxing.read(img)) === link
    const tz = performance.now() - t
    t = performance.now()
    const j = (await jsqr.read(img)) === link
    const tj = performance.now() - t
    await savePng(img, `${out}/${c.id}.png`)
    console.log(`${c.id.padEnd(6)} ${img.width}x${img.height} make ${Math.round(tm)}ms zxing ${z ? "Y" : "n"} ${Math.round(tz)}ms jsqr ${j ? "Y" : "n"} ${Math.round(tj)}ms`)
  }
}
main()
