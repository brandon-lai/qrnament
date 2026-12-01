import jsQR from "jsqr"
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader"
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url"
import type { Decoder, JpegRoundTrip, Pixels } from "../core/stress"
import { makeCanvas as canvas, toBlob } from "./canvas"

export { surface } from "./canvas"

let prepared = false

/** Loads the decoder's WebAssembly from this site (never a CDN), and compiles it now rather than on first use. */
export async function warmZxing(): Promise<void> {
  if (!prepared) {
    prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? wasmUrl : prefix + path) } })
    prepared = true
  }
  await readBarcodes({ data: new Uint8ClampedArray(4 * 4 * 4), width: 4, height: 4 } as ImageData, { formats: ["QRCode"] })
}

export const zxing: Decoder = {
  name: "ZXing",
  async read(img) {
    const r = await readBarcodes(img as ImageData, { formats: ["QRCode"], tryHarder: true, tryRotate: false, tryInvert: false, maxNumberOfSymbols: 1 })
    return r.find((x) => x.isValid)?.text ?? null
  },
}

export const jsqr: Decoder = {
  name: "jsQR",
  async read(img) {
    return jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data ?? null
  },
}

/** The browser's own JPEG encoder, as a phone's screenshot or share sheet would use. */
export const jpeg: JpegRoundTrip = async (img: Pixels, quality: number) => {
  const c = canvas(img.width, img.height)
  const ctx = c.getContext("2d") as CanvasRenderingContext2D
  ctx.putImageData(new ImageData(img.data as ImageDataArray, img.width, img.height), 0, 0)
  const blob = await toBlob(c, "image/jpeg", quality)
  const bmp = await createImageBitmap(blob)
  const d = canvas(img.width, img.height)
  const dctx = d.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D
  dctx.drawImage(bmp, 0, 0)
  bmp.close()
  return dctx.getImageData(0, 0, img.width, img.height)
}
