import { describe, expect, it } from "vitest"
import { tune } from "../tune"

/** A fake trial: passes at or above `threshold` for a seed, fails below. */
const thresholdTrial = (thresholds: Record<number, number>) => async (seed: number, strengths: number[]) =>
  strengths.map((s) => ({ pass: s >= thresholds[seed] }))

describe("tune", () => {
  it("brackets the threshold to within 0.05 and returns a strength that passed", async () => {
    for (const t of [0.31, 0.47, 0.552, 0.58, 0.63, 0.71, 0.9, 1]) {
      for (const k of [1, 2, 3, 4]) {
        const r = await tune([1], k, thresholdTrial({ 1: t }))
        expect(r.ok).toBe(true)
        if (r.ok) {
          expect(r.strength).toBeGreaterThanOrEqual(t)
          expect(r.strength - t).toBeLessThanOrEqual(0.05 + 1e-9)
        }
      }
    }
  })

  it("finishes typical trees in one round of four", async () => {
    for (const t of [0.56, 0.59, 0.61, 0.64]) {
      const r = await tune([1], 4, thresholdTrial({ 1: t }))
      expect(Math.max(...r.steps.map((s) => s.round))).toBe(0)
    }
  })

  it("moves to the next seed when one can't pass at full strength, and gives up after all fail", async () => {
    const r = await tune([1, 2, 3], 4, thresholdTrial({ 1: 2, 2: 0.6, 3: 0.5 }))
    expect(r.ok && r.seed).toBe(2)
    const none = await tune([1, 2, 3], 4, thresholdTrial({ 1: 2, 2: 2, 3: 2 }))
    expect(none.ok).toBe(false)
    expect(new Set(none.steps.map((s) => s.seed)).size).toBe(3)
  })

  it("never tests below the floor", async () => {
    const r = await tune([1], 4, thresholdTrial({ 1: 0.3 }), { floor: 0.7 })
    expect(Math.min(...r.steps.map((s) => s.strength))).toBeGreaterThanOrEqual(0.7)
  })
})
