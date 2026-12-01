// Node stand-ins for what the browser worker gets from OffscreenCanvas and zxing-wasm's fetch.
import { createCanvas, ImageData, loadImage } from "@napi-rs/canvas"
import jsQR from "jsqr"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader"
import type { Surface } from "../src/core/base"
import type { Decoder, JpegRoundTrip, Pixels } from "../src/core/stress"

const require = createRequire(import.meta.url)
const wasm = readFileSync(require.resolve("zxing-wasm/reader/zxing_reader.wasm"))
prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) as ArrayBuffer }, fireImmediately: true })

export const zxing: Decoder = {
  name: "zxing",
  async read(img) {
    const r = await readBarcodes(img as never, { formats: ["QRCode"], tryHarder: true, tryRotate: false, tryInvert: false, maxNumberOfSymbols: 1 })
    return r.find((x) => x.isValid)?.text ?? null
  },
}

export const jsqr: Decoder = {
  name: "jsqr",
  async read(img) {
    return jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data ?? null
  },
}

export const jpeg: JpegRoundTrip = async (img, quality) => {
  const c = createCanvas(img.width, img.height)
  const ctx = c.getContext("2d")
  ctx.putImageData(new ImageData(img.data, img.width, img.height), 0, 0)
  const buf = await c.encode("jpeg", Math.round(quality * 100))
  const im = await loadImage(buf)
  const d = createCanvas(img.width, img.height)
  const dctx = d.getContext("2d")
  dctx.drawImage(im, 0, 0)
  return dctx.getImageData(0, 0, img.width, img.height) as unknown as Pixels
}

export const surface = (w: number, h: number): Surface => {
  const c = createCanvas(w, h)
  return { ctx: c.getContext("2d") as never }
}

export async function savePng(img: Pixels, path: string): Promise<void> {
  const c = createCanvas(img.width, img.height)
  c.getContext("2d").putImageData(new ImageData(img.data, img.width, img.height), 0, 0)
  const { writeFileSync } = await import("node:fs")
  writeFileSync(path, await c.encode("png"))
}
