export const SORT_OPTIONS = [
  ['date-asc', 'Date, oldest first'],
  ['date-desc', 'Date, newest first'],
  ['amount-desc', 'Amount, largest first'],
  ['amount-asc', 'Amount, smallest first'],
  ['description', 'Description, A–Z'],
]

const byDate = (a, b) => (a.date ?? '').localeCompare(b.date ?? '')

const COMPARE = {
  'date-asc': byDate,
  'date-desc': (a, b) => byDate(b, a),
  'amount-desc': (a, b) => b.amount - a.amount,
  'amount-asc': (a, b) => a.amount - b.amount,
  description: (a, b) => a.description.localeCompare(b.description),
}

// Ties fall back to file order so the list never shuffles between renders.
export function filterAndSort(list, query, sort) {
  const q = query.trim().toLowerCase()
  const filtered = q
    ? list.filter(t => `${t.description} ${t.hint} ${t.rawDate} ${(t.amount / 100).toFixed(2)}`.toLowerCase().includes(q))
    : list
  const compare = COMPARE[sort] ?? COMPARE['date-asc']
  return [...filtered].sort((a, b) => compare(a, b) || a.order - b.order)
}
