// All money in the app is integer cents, so totals never pick up float drift.

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function formatCents(cents) {
  return USD.format(cents / 100)
}

// Parses what banks and spreadsheets put in an amount cell into integer cents.
// Handles "$1,234.56", "-12", "$-12", "(12.00)", "12.00-", "+5" and a Unicode minus.
// Returns null when the cell isn't a number.
export function parseAmount(input) {
  if (typeof input === 'number') return Number.isFinite(input) ? Math.round(input * 100) : null
  if (input == null) return null

  let s = String(input).trim().replace(/−/g, '-').replace(/usd/gi, '')
  let negative = false
  if (/^\(.*\)$/.test(s)) {
    negative = true
    s = s.slice(1, -1)
  }
  s = s.replace(/[$,\s]/g, '')
  if (s.endsWith('-')) {
    negative = !negative
    s = s.slice(0, -1)
  }
  if (s.startsWith('-')) {
    negative = !negative
    s = s.slice(1)
  } else if (s.startsWith('+')) {
    s = s.slice(1)
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null

  const cents = Math.round(Number(s) * 100)
  return negative && cents !== 0 ? -cents : cents
}
