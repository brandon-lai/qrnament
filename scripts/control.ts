// Side-by-side at glance size: the tree with its code, and the same tree with the code swapped for decoys.
import { createCanvas, ImageData } from "@napi-rs/canvas"
import { writeFileSync } from "node:fs"
import { renderBase } from "../src/core/base"
import { encode } from "../src/core/encode"
import { layout, REGION } from "../src/core/layout"
import { shrink } from "../src/core/pixels"
import { paramsAt } from "../src/core/tune"
import { surface } from "./node-env"

const link = process.env.LINK ?? "https://example.com/party"
const seed = Number(process.env.SEED ?? 2)
const s = Number(process.env.STRENGTH ?? 0.45)
const f = Number(process.env.F ?? 4)
const code = encode(link)
const lay = layout(code, seed)
const withCode = renderBase(code, lay, paramsAt(s), surface)
const ctl = { ...lay, region: lay.region.map((r) => (r === REGION.code ? REGION.foliage : r)) as Uint8Array, ornaments: lay.ornaments.map((o) => (o.role === "finder" || o.role === "align" ? { ...o, role: "fake" as const, variant: 2 } : o)) }
const without = renderBase(code, ctl, paramsAt(s), surface)
const a = shrink(withCode.full, f), b = shrink(without.full, f)
const c = createCanvas(a.width * 2 + 20, a.height)
const ctx = c.getContext("2d")
ctx.fillStyle = "#888"; ctx.fillRect(0, 0, c.width, c.height)
ctx.putImageData(new ImageData(a.data, a.width, a.height), 0, 0)
ctx.putImageData(new ImageData(b.data, b.width, b.height), a.width + 20, 0)
writeFileSync(process.env.OUT ?? "/tmp/control.png", c.toBuffer("image/png"))
