import { describe, expect, it } from "vitest"
import { encode } from "../encode"
import { layout, REGION, RING } from "../layout"

describe("layout", () => {
  const links = ["https://bit.ly/3xYz9Ab", "https://example.com/party", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"]

  it("has no foliage above the tip, whatever the column count's parity", () => {
    for (const link of links) {
      for (const seed of [1, 2, 3]) {
        const lay = layout(encode(link), seed)
        const tip = lay.halfWidth.findIndex((w) => w > 0)
        for (let y = 0; y < tip; y++) for (let x = 0; x < lay.cols; x++) expect(lay.region[y * lay.cols + x]).toBe(REGION.outside)
      }
    }
  })

  it("surrounds the code with at least RING decoy modules inside the tree", () => {
    for (const link of links) {
      const code = encode(link)
      const lay = layout(code, 7)
      for (let y = lay.codeY - RING; y < lay.codeY + code.size + RING; y++) {
        for (let x = lay.codeX - RING; x < lay.codeX + code.size + RING; x++) {
          const inCode = x >= lay.codeX && y >= lay.codeY && x < lay.codeX + code.size && y < lay.codeY + code.size
          expect(lay.region[y * lay.cols + x]).toBe(inCode ? REGION.code : REGION.foliage)
        }
      }
    }
  })

  it("keeps decoy ornaments out of the code and its ring", () => {
    for (const link of links) {
      const code = encode(link)
      for (const seed of [1, 2, 3, 4, 5]) {
        const lay = layout(code, seed)
        for (const o of lay.ornaments.filter((o) => o.role === "fake" || o.role === "bauble")) {
          const clear =
            o.cx + o.r < lay.codeX - RING || o.cx - o.r > lay.codeX + code.size + RING || o.cy + o.r < lay.codeY - RING || o.cy - o.r > lay.codeY + code.size + RING
          expect(clear).toBe(true)
        }
      }
    }
  })
})
