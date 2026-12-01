// Builds the page's OKLCH ramps (better-colors): one hue held end to end, chroma peaking
// mid-ramp as a share of that hue's own sRGB maximum, fine steps at the light end. Prints the
// CSS primitives and the contrast of every pair a role uses.
import { clampChroma, formatHex, oklch, wcagContrast } from "culori"

const L = { 50: 0.975, 100: 0.948, 200: 0.912, 300: 0.86, 400: 0.72, 500: 0.6, 600: 0.5, 700: 0.42, 800: 0.345, 900: 0.275, 950: 0.215 }
// Share of the hue's max in-gamut chroma at each step: low at the ends, peak mid-ramp.
const share = { 50: 0.16, 100: 0.24, 200: 0.34, 300: 0.46, 400: 0.62, 500: 0.72, 600: 0.74, 700: 0.72, 800: 0.66, 900: 0.6, 950: 0.55 }

function maxChroma(l, h) {
  const c = clampChroma({ mode: "oklch", l, c: 0.4, h }, "oklch")
  return c.c
}
function ramp(name, h, scale = 1, cap = 1) {
  const out = {}
  for (const k of Object.keys(L)) {
    const l = L[k]
    const c = Math.min(cap, maxChroma(l, h) * share[k] * scale)
    out[k] = { l, c, h, hex: formatHex(clampChroma({ mode: "oklch", l, c, h }, "oklch")) }
  }
  return { name, out }
}
const ramps = [
  // Neutrals: tinted toward the pine anchor, chroma 0.005-0.018.
  ramp("linen", 150, 1, 0.016),
  ramp("pine", 165, 1),
  ramp("cranberry", 18, 1),
  ramp("amber", 75, 1),
]
// The light end of the neutral ramp gets the faintest tint.
for (const k of ["50", "100", "200"]) {
  const s = ramps[0].out[k]
  s.c = Math.min(s.c, 0.008)
  s.hex = formatHex({ mode: "oklch", l: s.l, c: s.c, h: s.h })
}
for (const r of ramps) {
  console.log(`  /* ${r.name} */`)
  for (const [k, v] of Object.entries(r.out)) console.log(`  --${r.name}-${k}: oklch(${v.l.toFixed(3)} ${v.c.toFixed(3)} ${v.h});  /* ${v.hex} */`)
}
const hex = (n, k) => ramps.find((r) => r.name === n).out[k].hex
const pairs = [
  ["body text", "linen", 900, "linen", 50],
  ["body text on well", "linen", 900, "linen", 100],
  ["muted text", "linen", 600, "linen", 50],
  ["muted text on well", "linen", 600, "linen", 100],
  ["input edge (3:1)", "linen", 400, "linen", 50],
  ["primary label", "pine", 50, "pine", 700],
  ["primary hover label", "pine", 50, "pine", 800],
  ["link/accent text", "pine", 700, "linen", 50],
  ["selected text on tint", "pine", 800, "pine", 100],
  ["error text", "cranberry", 700, "linen", 50],
  ["error text on tint", "cranberry", 800, "cranberry", 50],
  ["warning text on tint", "amber", 800, "amber", 50],
  ["focus ring (3:1)", "pine", 600, "linen", 50],
]
console.log("\ncontrast:")
for (const [label, a, ak, b, bk] of pairs) console.log(`  ${label.padEnd(24)} ${a}-${ak} on ${b}-${bk}: ${wcagContrast(hex(a, ak), hex(b, bk)).toFixed(2)}`)
