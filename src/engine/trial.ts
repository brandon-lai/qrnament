import { renderBase, type Surface } from "../core/base"
import { encode, type Code } from "../core/encode"
import { layout, type Layout } from "../core/layout"
import { CASES, PRINT_CASE, stress, type Decoder, type JpegRoundTrip } from "../core/stress"
import { paramsAt } from "../core/tune"

export type TrialRequest = { text: string; seed: number; strength: number; print: boolean }
export type TrialResult = { pass: boolean; failed?: string; ms: number }

/** Everything a trial needs from its environment: a canvas, a JPEG codec and the two decoders. */
export type Env = { surface: (w: number, h: number) => Surface; jpeg: JpegRoundTrip; decoders: Decoder[] }

/** Renders one candidate and stress-tests it. Caches the code and layouts between calls. */
export function trialRunner(env: Env): (req: TrialRequest) => Promise<TrialResult> {
  let code: Code | null = null
  const layouts = new Map<number, Layout>()
  return async (req) => {
    const t0 = performance.now()
    if (!code || code.text !== req.text) {
      code = encode(req.text)
      layouts.clear()
    }
    let lay = layouts.get(req.seed)
    if (!lay) layouts.set(req.seed, (lay = layout(code, req.seed)))
    const base = renderBase(code, lay, paramsAt(req.strength), env.surface)
    const r = await stress(base, req.text, env.decoders, env.jpeg, req.print ? [PRINT_CASE, ...CASES] : CASES)
    return { pass: r.pass, failed: r.failed?.caseId, ms: performance.now() - t0 }
  }
}
