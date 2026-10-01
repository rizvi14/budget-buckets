export const emptySelection = { ids: new Set(), anchor: null }

// File-explorer selection: plain click selects one, Ctrl toggles one,
// Shift selects the range from the anchor (Ctrl+Shift adds the range to what's selected).
// `ordered` is the list the click happened in, in on-screen order.
export function nextSelection(selection, id, ordered, { shift = false, toggle = false } = {}) {
  if (shift && selection.anchor != null && ordered.includes(selection.anchor) && ordered.includes(id)) {
    const a = ordered.indexOf(selection.anchor)
    const b = ordered.indexOf(id)
    const range = ordered.slice(Math.min(a, b), Math.max(a, b) + 1)
    return { ids: new Set(toggle ? [...selection.ids, ...range] : range), anchor: selection.anchor }
  }
  if (toggle) {
    const ids = new Set(selection.ids)
    if (ids.has(id)) ids.delete(id)
    else ids.add(id)
    return { ids, anchor: id }
  }
  return { ids: new Set([id]), anchor: id }
}
