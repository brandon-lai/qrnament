import { Check, CircleAlert, CircleCheck, Copy, Download, RefreshCw, TriangleAlert } from "lucide-static"
import { encode } from "./core/encode"
import { layout, type Layout } from "./core/layout"
import { checkLink, MAX_BYTES, MAX_VERSION, WARN_VERSION } from "./core/link"
import { CASES } from "./core/stress"
import { paramsAt, type TuneStep } from "./core/tune"
import { generate, type Generated } from "./engine/generate"
import { Pool } from "./engine/pool"
import { canCopyImage, copyPng, fileName, pngBlob, save, svgBlob } from "./ui/files"
import { Preview } from "./ui/preview"

// The script draws the reveal overlay, so its hidden-at-rest state is scoped to scripted pages.
document.documentElement.classList.add("js")

const $ = <T extends Element>(sel: string) => document.querySelector(sel) as T
const form = $<HTMLFormElement>("#maker")
const input = $<HTMLInputElement>("#link")
const generateBtn = $<HTMLButtonElement>("#generate")
const generateLabel = generateBtn.querySelector(".btn-label")!
const fieldError = $<HTMLParagraphElement>("#link-error")
const statusBody = $<HTMLDivElement>("#status-body")
const announcer = $<HTMLParagraphElement>("#announce")
const canvas = $<HTMLCanvasElement>("#tree")
const caption = $<HTMLElement>("#caption")
const actions = $<HTMLElement>("#actions")
const revealToggle = $<HTMLInputElement>("#reveal-toggle")
const printToggle = $<HTMLInputElement>("#print-toggle")
const pngBtn = $<HTMLButtonElement>("#download-png")
const svgBtn = $<HTMLButtonElement>("#download-svg")
const copyBtn = $<HTMLButtonElement>("#copy")
const regenBtn = $<HTMLButtonElement>("#regenerate")

const icon = (svg: string) => svg.replace("<svg", '<svg aria-hidden="true" focusable="false"').trim()
pngBtn.innerHTML = `${icon(Download)}<span>Download PNG</span>`
svgBtn.innerHTML = `${icon(Download)}<span>Download SVG</span>`
copyBtn.innerHTML = `<span class="icon-swap" aria-hidden="true">${icon(Copy)}${icon(Check)}</span><span class="copy-label">Copy image</span>`
regenBtn.innerHTML = `${icon(RefreshCw)}<span>Regenerate</span>`
if (!canCopyImage()) copyBtn.hidden = true

const frameEl = $<HTMLElement>("#frame")
const preview = new Preview(frameEl, canvas, $<SVGSVGElement>("#reveal"))
preview.showEmpty(layout(encode("https://example.com/party"), 1))

const pool = new Pool()
void pool.warm()

type Result = Generated & { lay: Layout }
let result: Result | null = null
let running = false

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const bytes = (s: string) => new TextEncoder().encode(s).length
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function announce(text: string): void {
  // Cleared first, so the same message twice is still read.
  announcer.textContent = ""
  requestAnimationFrame(() => (announcer.textContent = text))
}

function showFieldError(text: string): void {
  fieldError.innerHTML = `${icon(CircleAlert)}<span>${esc(text)}</span>`
  input.setAttribute("aria-invalid", "true")
  input.focus()
}

function clearFieldError(): void {
  fieldError.replaceChildren()
  input.removeAttribute("aria-invalid")
}

/**
 * The contrast search, drawn: a tick per strength tried (tall: passed, short: failed), the kept
 * one marked. Positions are set through the CSSOM after insertion, since the page's CSP allows no
 * inline style attributes.
 */
function meter(steps: TuneStep[], chosen: number | null): string {
  const ticks = steps.map((s) => `<span class="meter-tick ${s.pass ? "pass" : "fail"}" data-at="${s.strength}"></span>`).join("")
  const best = chosen ?? Math.min(...steps.filter((s) => s.pass).map((s) => s.strength))
  const found = Number.isFinite(best)
  const marker = found ? `<span class="meter-marker" data-at="${best}"></span>` : ""
  const label =
    chosen === null
      ? `Contrast search: ${plural(steps.length, "version", "versions")} tested${found ? `, lowest passing so far ${Math.round(best * 100)} of 100` : ""}.`
      : `Lowest contrast that passed every test: ${Math.round(chosen * 100)} of 100, after ${plural(steps.length, "version", "versions")}.`
  return `<div class="meter" role="img" aria-label="${esc(label)}">
    <div class="meter-head" aria-hidden="true"><span>Contrast</span><span>${found ? `${Math.round(best * 100)} of 100` : "Searching"}</span></div>
    <div class="meter-track" aria-hidden="true">${ticks}${marker}</div>
    <div class="meter-ends" aria-hidden="true"><span>Hidden</span><span>Bold</span></div>
  </div>`
}

function placeMeter(): void {
  for (const el of statusBody.querySelectorAll<HTMLElement>("[data-at]")) el.style.left = `${(Number(el.dataset.at) * 100).toFixed(1)}%`
}

function renderRunning(steps: TuneStep[]): void {
  const n = steps.length
  statusBody.innerHTML = `<p class="status-line">Stitching your tree and testing it with two scanners.${n ? ` Tested ${plural(n, "version", "versions")} so far.` : ""}</p>${n ? meter(steps, null) : ""}`
  placeMeter()
}

function renderDone(r: Result, steps: TuneStep[]): void {
  const secs = (r.ms / 1000).toFixed(1)
  const cases = CASES.length + (r.print ? 1 : 0)
  const long = r.code.version >= WARN_VERSION
  statusBody.innerHTML = `
    <span class="badge">${icon(CircleCheck)}Scan test passed</span>
    ${meter(steps, r.strength)}
    <p class="status-line">Both scanners read the exact link back through all ${cases} distortions${r.print ? ", printer ink spread included" : ""}. ${plural(steps.length, "version", "versions")} tested in ${secs}&nbsp;s; this is the least visible one that passed.</p>
    ${long ? `<div class="notice notice-warning">${icon(TriangleAlert)}<p>This link is long, so its code needs more, smaller squares and hides less well. A shorter link gives a better-hidden tree.</p></div>` : ""}`
  placeMeter()
}

function renderFailed(text: string): void {
  statusBody.innerHTML = `<div class="notice notice-error">${icon(CircleAlert)}<p>${esc(text)}</p></div>`
}

function setRunning(on: boolean): void {
  running = on
  generateBtn.setAttribute("aria-busy", String(on))
  if (on) generateBtn.setAttribute("aria-disabled", "true")
  else generateBtn.removeAttribute("aria-disabled")
  generateLabel.textContent = on ? "Testing…" : "Generate tree"
  for (const el of [revealToggle, printToggle, pngBtn, svgBtn, copyBtn, regenBtn]) el.disabled = on
  preview.setBusy(on && !!result)
}

async function run(link: string, seed?: number): Promise<void> {
  if (running) return
  setRunning(true)
  const steps: TuneStep[] = []
  renderRunning(steps)
  announce("Generating your tree.")
  try {
    const res = await generate(pool, link, { print: printToggle.checked, seed }, (p) => {
      steps.push(p.step)
      renderRunning(steps)
    })
    setRunning(false)
    if (!res.ok) {
      result = null
      actions.hidden = true
      preview.showEmpty(layout(encode(link), 1))
      const text = "This link wouldn’t scan reliably, even at full contrast. Try a shorter link, or run it through a link shortener first."
      renderFailed(text)
      announce(text)
      return
    }
    const lay = layout(res.code, res.seed)
    result = { ...res, lay }
    preview.show(lay, paramsAt(res.strength), res.code)
    canvas.setAttribute("aria-label", `A Christmas tree with a hidden code that opens ${link}`)
    caption.textContent = "Point your phone’s camera at the tree to try it."
    renderDone(result, steps)
    actions.hidden = false
    // On a phone the tree may be below the fold: bring it into view.
    const box = frameEl.getBoundingClientRect()
    if (box.bottom > innerHeight || box.top < 0) frameEl.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    announce(`Scan test passed. Your tree is ready.${res.code.version >= WARN_VERSION ? " The link is long, so the code hides less well." : ""}`)
  } catch (err) {
    console.error(err)
    setRunning(false)
    const text = "Something went wrong while testing the tree. Reload the page and try again."
    renderFailed(text)
    announce(text)
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault()
  if (running) return
  const checked = checkLink(input.value)
  if (!checked.ok) return showFieldError(checked.error)
  let version = Infinity
  try {
    version = encode(checked.link).version
  } catch {
    // Longer than any QR code holds.
  }
  if (version > MAX_VERSION) {
    return showFieldError(
      `This link is too long to hide in a tree: it has ${bytes(checked.link)} characters, and ${MAX_BYTES} is the most. A link shortener will make it fit.`,
    )
  }
  clearFieldError()
  if (checked.added) input.value = checked.link
  void run(checked.link)
})

input.addEventListener("input", () => {
  if (input.hasAttribute("aria-invalid")) clearFieldError()
})

revealToggle.addEventListener("change", () => preview.setReveal(revealToggle.checked))

printToggle.addEventListener("change", () => {
  // The same tree, re-tuned and re-tested for paper.
  if (result) void run(result.link, result.seed)
})

regenBtn.addEventListener("click", () => {
  if (result) void run(result.link)
})

pngBtn.addEventListener("click", async () => {
  if (!result) return
  pngBtn.disabled = true
  try {
    save(await pngBlob(result.lay, paramsAt(result.strength)), fileName(result.link, "png"))
  } finally {
    pngBtn.disabled = false
  }
})

svgBtn.addEventListener("click", () => {
  if (result) save(svgBlob(result.lay, paramsAt(result.strength)), fileName(result.link, "svg"))
})

let copiedTimer = 0
copyBtn.addEventListener("click", async () => {
  if (!result) return
  const label = copyBtn.querySelector(".copy-label")!
  clearTimeout(copiedTimer)
  try {
    await copyPng(result.lay, paramsAt(result.strength))
    copyBtn.dataset.copied = ""
    label.textContent = "Copied"
    announce("Image copied.")
    copiedTimer = window.setTimeout(() => {
      delete copyBtn.dataset.copied
      label.textContent = "Copy image"
    }, 2000)
  } catch {
    label.textContent = "Couldn’t copy"
    announce("Couldn’t copy the image. Download it instead.")
    copiedTimer = window.setTimeout(() => (label.textContent = "Copy image"), 2500)
  }
})

// Read-only state for the headless checks in scripts/.
Object.defineProperty(window, "__qrnament", {
  value: {
    get result() {
      return result
    },
    get running() {
      return running
    },
  },
})
