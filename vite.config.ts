import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { defineConfig } from "vite"

// The production headers (vercel.json), applied to `vite preview` too, so the CSP is tested locally.
const vercel = JSON.parse(readFileSync(resolve(import.meta.dirname, "vercel.json"), "utf8"))
const headers = Object.fromEntries(vercel.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]))

export default defineConfig({
  worker: { format: "es" },
  preview: { headers },
  build: {
    target: "es2022",
    rolldownOptions: {
      input: { main: resolve(import.meta.dirname, "index.html"), notFound: resolve(import.meta.dirname, "404.html") },
    },
  },
})
