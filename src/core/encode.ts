import QRCode from "qrcode"

/** What each module of the symbol is for. Only `data` modules carry the link. */
export const KIND = { data: 0, finder: 1, separator: 2, timing: 3, alignment: 4, format: 5 } as const

export type Code = {
  text: string
  version: number
  /** Modules per side: 21 + 4 × (version − 1). */
  size: number
  /** 1 where the module is dark, row-major. */
  dark: Uint8Array
  /** KIND of each module, row-major. */
  kind: Uint8Array
  /** Top-left module of each 7×7 finder: top-left, top-right, bottom-left. */
  finders: [number, number][]
  /** Centre module of each 5×5 alignment pattern. */
  aligns: [number, number][]
}

/** Row/column coordinates of alignment pattern centres for a version (ISO 18004 Annex E). */
export function alignmentCoords(version: number): number[] {
  if (version === 1) return []
  const count = Math.floor(version / 7) + 2
  const size = version * 4 + 17
  const step = size === 145 ? 26 : Math.ceil((size - 13) / (2 * count - 2)) * 2
  const out = [size - 7]
  for (let i = 1; i < count - 1; i++) out.push(out[i - 1] - step)
  out.push(6)
  return out.reverse()
}

/** Encodes the link at error correction level H, in the smallest version that holds it. */
export function encode(text: string): Code {
  const q = QRCode.create(text, { errorCorrectionLevel: "H" })
  const size = q.modules.size
  const dark = Uint8Array.from(q.modules.data, (v) => (v ? 1 : 0))
  const kind = new Uint8Array(size * size)
  const reserved = (q.modules as unknown as { reservedBit: Uint8Array }).reservedBit
  for (let i = 0; i < size * size; i++) if (reserved[i]) kind[i] = KIND.format
  const finders: [number, number][] = [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ]
  for (const [fx, fy] of finders) {
    for (let y = fy - 1; y <= fy + 7; y++) {
      for (let x = fx - 1; x <= fx + 7; x++) {
        if (x < 0 || y < 0 || x >= size || y >= size) continue
        const inside = x >= fx && x < fx + 7 && y >= fy && y < fy + 7
        kind[y * size + x] = inside ? KIND.finder : KIND.separator
      }
    }
  }
  for (let i = 8; i < size - 8; i++) {
    kind[6 * size + i] = KIND.timing
    kind[i * size + 6] = KIND.timing
  }
  const coords = alignmentCoords(q.version)
  const aligns: [number, number][] = []
  for (const cy of coords) {
    for (const cx of coords) {
      const nearFinder = (cx < 9 && cy < 9) || (cx > size - 10 && cy < 9) || (cx < 9 && cy > size - 10)
      if (nearFinder) continue
      aligns.push([cx, cy])
      for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) kind[y * size + x] = KIND.alignment
    }
  }
  return { text, version: q.version, size, dark, kind, finders, aligns }
}
