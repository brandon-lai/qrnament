/**
 * The tree's colours. Scanners only see brightness, so every colour belongs to a class: dark
 * (luma under ~60 of 255 in both Rec. 601 and Rec. 709) or light (over ~195). Hue is free, and
 * that freedom is most of the camouflage.
 */
export const PALETTE = {
  paper: "#f3eee3",
  /** Dark class: deep evergreens, the odd berry-dark cell for depth. */
  needleDark: ["#0c2b20", "#103426", "#0b2725", "#1a3320"],
  /** Light class: frosted greens. */
  needleLight: ["#cfe3c8", "#dcebd2", "#c4dcc6", "#e3efda"],
  garland: ["#f3d77e", "#f7e3a3", "#efcd6a", "#f9ebbd"],
  snow: ["#f8f8f2", "#edf3f1", "#fbf9f1", "#e7efee"],
  light: ["#ffe5a3", "#fde2d8", "#fff3cc", "#e2f0ff"],
  /** What cells fade towards at low contrast: a mid needle green (luma ≈ 128). */
  mid: "#6b8f78",
  centerDark: "#04150f",
  centerLight: "#fffcf2",
  /** Ornament colourways: [dark ring, light ring, sheen]. The sheen stays in the dark class. */
  ornaments: [
    ["#6b0f22", "#f4d47a", "#a3354d"],
    ["#132a5e", "#e6ebf3", "#3d5b96"],
    ["#0c3d36", "#f5e3b5", "#2f6d62"],
  ],
  /** Star and bauble caps: gold, pale gold (light class), deep gold. */
  star: ["#f2c447", "#ffe7a6", "#c9952a"],
  trunk: ["#4a2f1d", "#5a3a24", "#3d2617"],
  /** The empty chart shown before a tree exists: unstitched cells on the same paper. */
  chart: "#e6e0d1",
  chartStar: "#ebdcaf",
} as const

export type RGB = [number, number, number]

export function hex(c: string): RGB {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function css([r, g, b]: RGB): string {
  return `#${((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1)}`
}

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** Rec. 601 luma, what most phone decoders binarise. */
export function luma([r, g, b]: RGB): number {
  return 0.299 * r + 0.587 * g + 0.114 * b
}
