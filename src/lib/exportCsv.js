import Papa from 'papaparse'
import { monthName, orderedMonths } from './library.js'
import { EXCLUDED, computeTotals } from './totals.js'

const dollars = cents => (cents / 100).toFixed(2)

function bucketLabel(buckets, assignments, txId) {
  const where = assignments[txId]
  if (where === EXCLUDED) return 'Not spending'
  return buckets.find(b => b.id === where)?.name ?? ''
}

// Amounts are written spending-positive, the same convention the app uses.
export function transactionsCsv({ buckets, transactions, assignments }) {
  return Papa.unparse({
    fields: ['Date', 'Description', 'Amount', 'Bank Category', 'Bucket'],
    data: transactions.map(t => [t.date ?? t.rawDate, t.description, dollars(t.amount), t.hint, bucketLabel(buckets, assignments, t.id)]),
  })
}

export function budgetCsv(session) {
  const { byBucket } = computeTotals(session)
  return Papa.unparse({
    fields: ['Category', 'Budget', 'Spent', 'Remaining'],
    data: session.buckets.map(b => [b.name, dollars(b.budget), dollars(byBucket[b.id].spent), dollars(byBucket[b.id].remaining)]),
  })
}

// One row per bucket per month: the shape a pivot table or notebook wants.
export function historyCsv({ columns, rows }) {
  const data = []
  columns.forEach((column, i) => {
    for (const row of rows) {
      const cell = row.cells[i]
      if (cell) data.push([column.label, row.name, dollars(cell.budget), dollars(cell.spent), dollars(cell.budget - cell.spent), cell.count])
    }
  })
  return Papa.unparse({ fields: ['Month', 'Bucket', 'Budget', 'Spent', 'Remaining', 'Transactions'], data })
}

export function allTransactionsCsv(library) {
  const data = []
  for (const month of orderedMonths(library).reverse()) {
    const { buckets, transactions, assignments } = month.session
    const name = monthName(month)
    for (const t of transactions) {
      data.push([name, t.date ?? t.rawDate, t.description, dollars(t.amount), t.hint, bucketLabel(buckets, assignments, t.id)])
    }
  }
  return Papa.unparse({ fields: ['Month', 'Date', 'Description', 'Amount', 'Bank Category', 'Bucket'], data })
}

export function downloadText(filename, text, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
