// Tunes every link in scripts/links.txt (zxing + jsQR, as the site does) and writes the shipped
// tree's stress images, its full PNG and a 1024 px preview, for the device-proxy decoders.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { renderBase } from "../src/core/base"
import { encode } from "../src/core/encode"
import { layout } from "../src/core/layout"
import { shrink } from "../src/core/pixels"
import { makeCases, PRINT_CASE, stress } from "../src/core/stress"
import { paramsAt, tune } from "../src/core/tune"
import { jpeg, jsqr, savePng, surface, zxing } from "./node-env"

const OUT = process.env.OUT ?? "/tmp/qrmatrix"
const shape = process.env.SHAPE ? Number(process.env.SHAPE) : undefined
const margin = Number(process.env.MARGIN ?? 0)
const floor = Number(process.env.FLOOR ?? 0)
const seeds = Number(process.env.SEEDS ?? 1)
const tuneCases = makeCases(Number(process.env.TUNE_BLUR ?? 0.25), Number(process.env.TUNE_BLUR1 ?? 0.11))
const evalCases = makeCases(0.22, 0.11)
const links = readFileSync(process.env.LINKS_FILE ?? "scripts/links.txt", "utf8").trim().split("\n")
async function main() {
  const report: string[] = []
  for (const [n, link] of links.entries()) {
    for (let k = 0; k < seeds; k++) {
      const code = encode(link)
      const cache = new Map<number, ReturnType<typeof layout>>()
      const t0 = performance.now()
      const r = await tune([1000 * k + 11 * n + 1, 1000 * k + 11 * n + 2, 1000 * k + 11 * n + 3], Number(process.env.K ?? 4), async (seed, strengths) => {
        const lay = cache.get(seed) ?? layout(code, seed)
        cache.set(seed, lay)
        const out = []
        for (const s of strengths) {
          const res = await stress(renderBase(code, lay, paramsAt(s), surface, { shape }), link, [zxing, jsqr], jpeg, tuneCases)
          out.push({ pass: res.pass, failed: res.failed?.caseId })
        }
        return out
      }, { floor })
      const ms = Math.round(performance.now() - t0)
      if (!r.ok) {
        report.push(`${n}\t${k}\t${link.length}\tv${code.version}\tFAILED\t${ms}`)
        continue
      }
      const s = Math.min(1, r.strength + margin)
      const base = renderBase(code, cache.get(r.seed)!, paramsAt(s), surface, { shape })
      const dir = `${OUT}/${n}-${k}`
      mkdirSync(dir, { recursive: true })
      writeFileSync(`${dir}/link`, link)
      const saves: Promise<void>[] = [savePng(base.full, `${dir}/full.png`), savePng(shrink(base.full, 2), `${dir}/p1024.png`)]
      await stress(base, link, [], jpeg, [...evalCases, PRINT_CASE], (id, img) => void saves.push(savePng(img, `${dir}/${id}.png`)))
      await Promise.all(saves)
      const rounds = Math.max(...r.steps.map((x) => x.round)) + 1
      report.push(`${n}\t${k}\t${link.length}\tv${code.version}\t${s.toFixed(3)}\t${ms}\t${rounds}`)
    }
  }
  writeFileSync(`${OUT}/report.tsv`, report.join("\n") + "\n")
  console.log(report.join("\n"))
}
main()
