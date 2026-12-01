import type { Params } from "./render"

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

const ramp = (s: number, a: number, b: number) => Math.min(1, Math.max(0, (s - a) / (b - a)))

/**
 * One strength, 0 (most hidden) to 1 (most robust), mapped onto the five numbers. The search
 * moves along this path, so "the lowest contrast that scans" is one number per tree. The first
 * half raises the centres (which barely change the look); only the second half pulls the outer
 * cells towards the data, which starts to show the code's blocks.
 */
export function paramsAt(s: number): Params {
  const a = ramp(s, 0, 0.5)
  const b = ramp(s, 0.5, 1)
  return {
    centerContrast: lerp(0.3, 1, a),
    centerSize: lerp(0.34, 0.42, a) + lerp(0, 0.12, b),
    decoyTone: lerp(0.75, 1, a),
    outerContrast: lerp(1, 0.82, b),
    lean: lerp(0, 0.5, b),
  }
}

/** Tests strengths for one seed, in parallel where it can; true where every case read back the exact link. */
export type Trial = (seed: number, strengths: number[]) => Promise<{ pass: boolean; failed?: string }[]>

export type TuneStep = { seed: number; strength: number; pass: boolean; failed?: string; round: number }

export type TuneResult =
  | { ok: true; seed: number; strength: number; steps: TuneStep[] }
  | { ok: false; seeds: number[]; steps: TuneStep[] }

/**
 * Stop narrowing once the bracket is this tight. 0.05 of strength moves the visibility score by
 * about 0.25 (calibration set), less than the difference between two seeds of the same link,
 * and stopping there lets most trees finish in one round.
 */
const PRECISION = 0.05

/**
 * First-round strengths for `k` parallel workers. Most trees pass between 0.54 and 0.62 (40
 * calibration trees: 10th percentile 0.54, median 0.59, 90th percentile 0.62), so the rungs sit
 * PRECISION apart across that band and a typical tree is bracketed in one round. The top rung is
 * full strength, so a seed that can't pass at all is known after one round too.
 */
export function ladder(k: number, floor = 0): number[] {
  const rungs: Record<number, number[]> = {
    1: [0.62],
    2: [0.6, 1],
    3: [0.56, 0.61, 1],
    4: [0.55, 0.6, 0.65, 1],
  }
  const r = rungs[Math.min(4, Math.max(1, k))]
  return [...new Set(r.map((s) => Math.max(s, floor)))]
}

/**
 * The PRD's search, widened across workers: each round tests `k` strengths at once and keeps
 * the bracket between the highest that failed and the lowest that passed, then splits it again.
 * Two or three rounds of four land within 0.025 of the threshold, where a one-at-a-time binary
 * search takes five or six. A seed that fails even at full strength is swapped for the next;
 * after every seed fails it gives up.
 */
export async function tune(seeds: number[], k: number, trial: Trial, opts: { floor?: number; maxRounds?: number; onStep?: (s: TuneStep) => void } = {}): Promise<TuneResult> {
  const floor = opts.floor ?? 0
  const maxRounds = opts.maxRounds ?? 5
  const steps: TuneStep[] = []
  const eps = 1e-9
  for (const seed of seeds) {
    // Nothing below 0.3 has ever passed, so the bracket starts just under it (or under the floor).
    let lo = Math.max(0.3, floor) - PRECISION
    let hi: number | null = null
    let round = 0
    let points = ladder(k, floor)
    while (round < maxRounds && points.length) {
      const results = await trial(seed, points)
      results.forEach((r, i) => {
        const step = { seed, strength: points[i], pass: r.pass, failed: r.failed, round }
        steps.push(step)
        opts.onStep?.(step)
      })
      round++
      const passed = points.filter((_, i) => results[i].pass)
      if (passed.length) hi = Math.min(hi ?? 1, ...passed)
      const failedBelow = points.filter((p, i) => !results[i].pass && (hi === null || p < hi))
      if (failedBelow.length) lo = Math.max(lo, ...failedBelow)
      if (hi === null) {
        // Full strength failed: no point narrowing, try the next seed.
        if (points.includes(1)) break
        points = [1]
        continue
      }
      if (hi - lo <= PRECISION + eps || hi <= floor + eps) break
      const top: number = hi
      const bottom = lo
      points = [...new Set(Array.from({ length: Math.max(1, k) }, (_, i) => Math.max(floor, Math.round((bottom + ((top - bottom) * (i + 1)) / (k + 1)) * 1000) / 1000)))].filter(
        (p) => p > bottom + eps && p < top - eps,
      )
    }
    if (hi !== null) return { ok: true, seed, strength: hi, steps }
  }
  return { ok: false, seeds, steps }
}
