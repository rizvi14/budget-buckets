import Papa from 'papaparse'
import { EXCLUDED, computeTotals } from './totals.js'

// Amounts are written spending-positive, the same convention the app uses.
export function transactionsCsv({ buckets, transactions, assignments }) {
  const names = new Map(buckets.map(b => [b.id, b.name]))
  return Papa.unparse({
    fields: ['Date', 'Description', 'Amount', 'Bank Category', 'Bucket'],
    data: transactions.map(t => {
      const where = assignments[t.id]
      const bucket = where === EXCLUDED ? 'Excluded' : names.get(where) ?? ''
      return [t.date ?? t.rawDate, t.description, (t.amount / 100).toFixed(2), t.hint, bucket]
    }),
  })
}

export function budgetCsv(session) {
  const { byBucket } = computeTotals(session)
  const dollars = cents => (cents / 100).toFixed(2)
  return Papa.unparse({
    fields: ['Category', 'Budget', 'Spent', 'Remaining'],
    data: session.buckets.map(b => [b.name, dollars(b.budget), dollars(byBucket[b.id].spent), dollars(byBucket[b.id].remaining)]),
  })
}

export function downloadText(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
