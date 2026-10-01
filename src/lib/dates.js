const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Normalizes a date cell to "YYYY-MM-DD", or null when it can't be read.
// Slash dates are read as US month/day/year, which is what US bank exports use.
export function parseDate(input) {
  if (input == null) return null
  const s = String(input).trim()
  if (!s) return null

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return toIso(+m[1], +m[2], +m[3])

  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/)
  if (m) {
    const year = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    return toIso(year, +m[1], +m[2])
  }

  const t = Date.parse(s)
  if (Number.isNaN(t)) return null
  const d = new Date(t)
  return toIso(d.getFullYear(), d.getMonth() + 1, d.getDate())
}

// "2026-09-03" -> "Sep 3"
export function formatShortDate(iso) {
  if (!iso) return ''
  const [, month, day] = iso.split('-').map(Number)
  return `${MONTHS[month - 1]} ${day}`
}

function toIso(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
