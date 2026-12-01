import { frame } from "../core/base"
import { makeCanvas, toBlob } from "../engine/canvas"
import { paint, PNG_LONG_SIDE, toSvg } from "../core/export"
import type { Context2D } from "../core/paint"
import type { Layout } from "../core/layout"
import type { Params } from "../core/render"

/** The tree as a PNG, at `longSide` pixels on its long side. */
export async function pngBlob(lay: Layout, params: Params, longSide = PNG_LONG_SIDE): Promise<Blob> {
  const f = frame(lay, longSide)
  const c = makeCanvas(f.width, f.height)
  paint(c.getContext("2d") as unknown as Context2D, lay, params, longSide)
  return toBlob(c, "image/png")
}

export function svgBlob(lay: Layout, params: Params): Blob {
  return new Blob([toSvg(lay, params)], { type: "image/svg+xml" })
}

/** "https://example.com/party?x=1" → "qrnament-example-com-party-x-1". */
export function fileName(link: string, ext: string): string {
  const slug = link
    .replace(/^[a-z]+:(\/\/)?/i, "")
    .replace(/^www\./i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/, "")
  return `qrnament-${slug || "tree"}.${ext}`
}

export function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export const canCopyImage = (): boolean => typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write

/**
 * Copies the tree as a PNG. The ClipboardItem is created inside the click with a promise for the
 * image, which is how Safari allows an asynchronous copy.
 */
export function copyPng(lay: Layout, params: Params): Promise<void> {
  return navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob(lay, params, 2048) })])
}
