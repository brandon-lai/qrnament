import { renderBase } from "../core/base"
import { encode, type Code } from "../core/encode"
import { layout } from "../core/layout"
import { newSeed } from "../core/random"
import { paramsAt, tune, type TuneStep } from "../core/tune"
import { visibility } from "../core/visibility"
import { frame } from "../core/base"
import { surface } from "./canvas"
import type { Pool } from "./pool"

/** Print mode tests the printer's dot gain too, and adds this much strength on top (then re-tests). */
export const PRINT_MARGIN = 0.08
/** A first seed that needs more than this tries one more seed, keeping the less visible tree. */
const SECOND_SEED_ABOVE = 0.7
/** ...if the first search took less than this. */
const SECOND_SEED_BUDGET_MS = 1600

export type Generated = {
  ok: true
  link: string
  code: Code
  seed: number
  strength: number
  print: boolean
  trials: number
  ms: number
}

export type Failed = { ok: false; trials: number; ms: number }

export type Progress = { tested: number; passed: number; step: TuneStep }

/**
 * The PRD's pipeline. Encode at level H, lay the tree out from a random seed, then search the
 * lowest strength at which every stress case reads back the exact link. A seed that can't pass at
 * full strength is swapped for a new one; after three, it fails.
 */
export async function generate(pool: Pool, link: string, opts: { print: boolean; seed?: number }, onProgress?: (p: Progress) => void): Promise<Generated | Failed> {
  const t0 = performance.now()
  const code = encode(link)
  let tested = 0
  let passed = 0
  const trial = (print: boolean) => (seed: number, strengths: number[]) =>
    Promise.all(strengths.map((strength) => pool.run({ text: link, seed, strength, print })))
  const onStep = (step: TuneStep) => {
    tested++
    if (step.pass) passed++
    onProgress?.({ tested, passed, step })
  }
  const seeds = [opts.seed ?? newSeed(), newSeed(), newSeed()]
  const first = await tune(seeds, pool.size, trial(opts.print), { onStep })
  if (!first.ok) return { ok: false, trials: tested, ms: performance.now() - t0 }
  let best = { seed: first.seed, strength: first.strength }

  if (!opts.print && first.strength > SECOND_SEED_ABOVE && performance.now() - t0 < SECOND_SEED_BUDGET_MS) {
    const second = await tune([newSeed()], pool.size, trial(false), { onStep })
    if (second.ok) {
      const score = (seed: number, s: number) => {
        const lay = layout(code, seed)
        const base = renderBase(code, lay, paramsAt(s), surface, {})
        return visibility(base.full, base.px, frame(lay).margin, code, lay).score
      }
      if (score(second.seed, second.strength) < score(best.seed, best.strength)) best = { seed: second.seed, strength: second.strength }
    }
  }

  if (opts.print && best.strength < 1) {
    const raised = Math.min(1, Math.round((best.strength + PRINT_MARGIN) * 1000) / 1000)
    const [check] = await trial(true)(best.seed, [raised])
    onStep({ seed: best.seed, strength: raised, pass: check.pass, failed: check.failed, round: -1 })
    if (check.pass) best = { seed: best.seed, strength: raised }
  }

  return { ok: true, link, code, seed: best.seed, strength: best.strength, print: opts.print, trials: tested, ms: performance.now() - t0 }
}
