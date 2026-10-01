// crypto.randomUUID only exists in secure contexts, so opening the dev server
// over a LAN IP would otherwise break bucket creation.
export function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}
