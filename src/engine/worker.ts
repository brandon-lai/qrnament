/// <reference lib="webworker" />
import { jpeg, jsqr, surface, warmZxing, zxing } from "./decoders"
import { trialRunner, type TrialRequest } from "./trial"

const run = trialRunner({ surface, jpeg, decoders: [zxing, jsqr] })
const ready = warmZxing()

self.onmessage = async (e: MessageEvent<{ id: number; req?: TrialRequest; warm?: boolean }>) => {
  const { id, req } = e.data
  try {
    await ready
    const result = req ? await run(req) : { pass: true, ms: 0 }
    self.postMessage({ id, result })
  } catch (err) {
    self.postMessage({ id, error: String(err) })
  }
}
