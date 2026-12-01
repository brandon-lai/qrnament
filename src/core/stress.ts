import { blur, brightness, crop, dotGain, shrink, tilt, type Pixels } from "./pixels"

export type { Pixels }

/** A decoder returns the text it read, or null. */
export type Decoder = { name: string; read(img: Pixels): Promise<string | null> }

/** Encodes as JPEG at `quality` (0–1) and decodes it again. */
export type JpegRoundTrip = (img: Pixels, quality: number) => Promise<Pixels>

/** The 100% render, and where the code sits in it, in pixels. */
export type Base = {
  full: Pixels
  /** The code plus its decoy ring plus a margin: what a phone held close sees. */
  close: { x: number; y: number; w: number; h: number }
  /** Pixels per module at 100%. */
  px: number
  paper: [number, number, number]
}

export type Case = {
  id: string
  /** What the case stands for, in words the page can show. */
  label: string
  make(base: Base, tools: { jpeg: JpegRoundTrip; half: () => Pixels; quarter: () => Pixels }): Promise<Pixels> | Pixels
}

/**
 * The PRD's distortions. 100% is the 2048 px picture; a phone held close sees about that, and one
 * at arm's length from a printed page about the 25% one. Everything else is applied at 50%.
 * Ordered cheapest and likeliest to fail first, since a candidate stops at its first failure.
 * `heavyBlur` is the stronger blur's sigma in modules: calibrated against Apple Vision (see
 * README), since the iPhone camera is stricter about blur than either browser decoder.
 */
export function makeCases(heavyBlur = 0.25, lightBlur = 0.11): Case[] {
  return [
    { id: "s25", label: "Scaled to 25%", make: (_, t) => t.quarter() },
    { id: "blur2", label: "Heavy blur", make: (b, t) => blur(t.half(), heavyBlur * (b.px / 2)) },
    { id: "tilt", label: "Tilted 15°", make: (b, t) => tilt(t.half(), 15, b.paper) },
    { id: "dark", label: "20% darker", make: (_, t) => brightness(t.half(), -0.2) },
    { id: "light", label: "20% brighter", make: (_, t) => brightness(t.half(), 0.2) },
    { id: "jpeg", label: "JPEG at quality 60", make: (_, t) => t.jpeg(t.half(), 0.6) },
    { id: "blur1", label: "Light blur", make: (b, t) => blur(t.half(), lightBlur * (b.px / 2)) },
    { id: "s50", label: "Scaled to 50%", make: (_, t) => t.half() },
    { id: "s100", label: "Full size, held close", make: (b) => crop(b.full, b.close.x, b.close.y, b.close.w, b.close.h) },
  ]
}

/**
 * The site tests a little harder than the PRD's two blurs: Apple Vision (the iPhone camera's
 * detector) still failed some heavily blurred trees that both browser decoders read, until the
 * tuner's heavy blur went from 0.22 to 0.25 modules. Validated on 40 trees: README, "Scan testing".
 */
export const HEAVY_BLUR = 0.25
export const CASES = makeCases()
/** The PRD's own strengths, for validation against other decoders. */
export const EVAL_CASES = makeCases(0.22, 0.11)

/** Print mode adds the printer's dot gain, so mid-tones that print darker still read right. */
export const PRINT_CASE: Case = { id: "print", label: "Printed (dot gain)", make: (_, t) => dotGain(t.half()) }

export type StressResult = {
  pass: boolean
  /** The first case and decoder that failed. */
  failed?: { caseId: string; decoder: string; got: string | null }
  /** How many decodes ran. */
  runs: number
}

/**
 * Runs every case through every decoder. A pass means every run read exactly `text`. Stops at
 * the first failure.
 */
export async function stress(
  base: Base,
  text: string,
  decoders: Decoder[],
  jpeg: JpegRoundTrip,
  cases: Case[] = CASES,
  onImage?: (caseId: string, img: Pixels) => void,
): Promise<StressResult> {
  let halfImg: Pixels | null = null
  let quarterImg: Pixels | null = null
  const tools = {
    jpeg,
    half: () => (halfImg ??= shrink(base.full, 2)),
    quarter: () => (quarterImg ??= shrink(tools.half(), 2)),
  }
  let runs = 0
  for (const c of cases) {
    const img = await c.make(base, tools)
    onImage?.(c.id, img)
    for (const d of decoders) {
      runs++
      const got = await d.read(img)
      if (got !== text) return { pass: false, failed: { caseId: c.id, decoder: d.name, got }, runs }
    }
  }
  return { pass: true, runs }
}
