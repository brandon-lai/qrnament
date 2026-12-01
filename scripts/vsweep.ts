// Writes the s25 / blur2 / s100 / full images for a link across strengths and render options.
import { mkdirSync } from "node:fs"
import { renderBase } from "../src/core/base"
import { encode } from "../src/core/encode"
import { layout } from "../src/core/layout"
import { CASES, stress } from "../src/core/stress"
import { paramsAt } from "../src/core/tune"
import { jpeg, savePng, surface } from "./node-env"

const link = process.env.LINK!
const seed = Number(process.env.SEED ?? 105)
const OUT = process.env.OUT ?? "/tmp/vs"
const S = (process.env.S ?? "0.5,0.6,0.7,0.8,0.9,1").split(",").map(Number)
const variants: Record<string, object> = JSON.parse(process.env.VARIANTS ?? '{"halftone":{}}')
async function main() {
  const code = encode(link)
  const lay = layout(code, seed)
  for (const [vn, opts] of Object.entries(variants))
    for (const s of S) {
      const base = renderBase(code, lay, paramsAt(s), surface, opts)
      const dir = `${OUT}/${vn}-${s}`
      mkdirSync(dir, { recursive: true })
      await savePng(base.full, `${dir}/full.png`)
      await stress(base, link, [], jpeg, CASES, (id, img) => void savePng(img, `${dir}/${id}.png`))
    }
}
main()
