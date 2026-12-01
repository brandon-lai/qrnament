import type { TrialRequest, TrialResult } from "./trial"

type Job = { id: number; req?: TrialRequest; resolve: (r: TrialResult) => void; reject: (e: Error) => void }

/**
 * Runs trials on a few module workers, so the page stays responsive while dozens of candidate
 * trees are rendered and decoded. Falls back to the main thread where workers can't draw
 * (no OffscreenCanvas).
 */
export class Pool {
  readonly size: number
  private workers: Worker[] = []
  private idle: Worker[] = []
  private queue: Job[] = []
  private pending = new Map<number, Job>()
  private nextId = 1
  private inline: ((req: TrialRequest) => Promise<TrialResult>) | null = null

  constructor() {
    const cores = navigator.hardwareConcurrency || 4
    const canDraw = typeof OffscreenCanvas !== "undefined" && typeof Worker !== "undefined"
    this.size = canDraw ? Math.max(1, Math.min(4, cores - 1)) : 1
    if (!canDraw) return
    for (let i = 0; i < this.size; i++) {
      const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" })
      w.onmessage = (e: MessageEvent<{ id: number; result?: TrialResult; error?: string }>) => this.done(w, e.data)
      w.onerror = (e) => {
        e.preventDefault()
        this.fallBack(String(e.message || "worker failed"))
      }
      this.workers.push(w)
      this.idle.push(w)
    }
  }

  /** Starts every worker's decoder compiling now, so the first tree doesn't wait for it. */
  warm(): Promise<unknown> {
    if (!this.workers.length) return this.useInline().then((run) => run)
    return Promise.all(this.workers.map(() => this.submit(undefined)))
  }

  run(req: TrialRequest): Promise<TrialResult> {
    return this.submit(req)
  }

  private submit(req: TrialRequest | undefined): Promise<TrialResult> {
    if (!this.workers.length) return this.useInline().then((run) => (req ? run(req) : { pass: true, ms: 0 }))
    return new Promise((resolve, reject) => {
      this.queue.push({ id: this.nextId++, req, resolve, reject })
      this.pump()
    })
  }

  private pump(): void {
    while (this.idle.length && this.queue.length) {
      const w = this.idle.pop()!
      const job = this.queue.shift()!
      this.pending.set(job.id, job)
      ;(w as Worker & { job?: number }).job = job.id
      w.postMessage({ id: job.id, req: job.req })
    }
  }

  private done(w: Worker, msg: { id: number; result?: TrialResult; error?: string }): void {
    const job = this.pending.get(msg.id)
    this.pending.delete(msg.id)
    this.idle.push(w)
    if (job) {
      if (msg.result) job.resolve(msg.result)
      else job.reject(new Error(msg.error ?? "trial failed"))
    }
    this.pump()
  }

  /** A worker that can't start (an old browser) hands every job to the main thread instead. */
  private fallBack(reason: string): void {
    console.warn("qrnament: workers unavailable, testing on the main thread:", reason)
    for (const w of this.workers) w.terminate()
    this.workers = []
    this.idle = []
    const jobs = [...this.pending.values(), ...this.queue]
    this.pending.clear()
    this.queue = []
    for (const j of jobs) this.submit(j.req).then(j.resolve, j.reject)
  }

  private async useInline(): Promise<(req: TrialRequest) => Promise<TrialResult>> {
    if (!this.inline) {
      const [{ jpeg, jsqr, surface, warmZxing, zxing }, { trialRunner }] = await Promise.all([import("./decoders"), import("./trial")])
      await warmZxing()
      this.inline = trialRunner({ surface, jpeg, decoders: [zxing, jsqr] })
    }
    return this.inline
  }
}
