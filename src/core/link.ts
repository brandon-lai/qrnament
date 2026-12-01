/**
 * The longest link accepted: version 8 at error correction H, 84 bytes. Longer links passed both
 * browser decoders but failed Apple Vision on a fifth of their distortions. See README,
 * "Maximum link length".
 */
export const MAX_VERSION = 8
export const MAX_BYTES = 84
/** Version 8 links (65 to 84 bytes) get a warning: they need higher contrast more often. */
export const WARN_VERSION = 8

const SCHEMES = ["http:", "https:", "mailto:", "tel:", "sms:"]

export type Checked = { ok: true; link: string; added: boolean } | { ok: false; error: string }

/**
 * Validates a pasted link and adds https:// when it has no scheme. Returns the text to encode:
 * what was typed (trimmed, plus the scheme), not the URL parser's rewrite, so the code opens
 * exactly the link the person gave.
 */
export function checkLink(raw: string): Checked {
  const text = raw.trim()
  if (!text) return { ok: false, error: "Paste a link first." }
  if (/\s/.test(text)) return { ok: false, error: "Links can’t contain spaces. Check for a stray space in the middle." }
  const scheme = /^([a-z][a-z0-9+.-]*):(\/\/)?/i.exec(text)
  // "example.com:8080" looks like a scheme to the regex; a scheme with no // followed by a digit is a port.
  const hasScheme = scheme && (scheme[2] || SCHEMES.includes(scheme[1].toLowerCase() + ":")) && !/^\d/.test(text.slice(scheme[0].length))
  const link = hasScheme ? text : `https://${text}`
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return { ok: false, error: "That doesn’t look like a link. Try something like example.com/party." }
  }
  if (!SCHEMES.includes(url.protocol)) return { ok: false, error: "Only web links work here (and mailto:, tel: or sms:)." }
  if ((url.protocol === "http:" || url.protocol === "https:") && !/\.[a-z0-9-]{2,}$/i.test(url.hostname) && url.hostname !== "localhost") {
    return { ok: false, error: "That doesn’t look like a link. Try something like example.com/party." }
  }
  return { ok: true, link, added: !hasScheme }
}
