import { parseAmount } from './money.js'
import { parseDate } from './dates.js'
import { makeId } from './id.js'
import { EXCLUDED } from './totals.js'

// Mappings refer to columns by index, so blank or duplicate header names still work.

export function toTable(rows) {
  const width = Math.max(0, ...rows.map(r => r.length))
  const [head = [], ...body] = rows
  const headers = Array.from({ length: width }, (_, i) => head[i] || `Column ${i + 1}`)
  return { headers, rows: body }
}

function findColumn(headers, patterns, taken = []) {
  for (const pattern of patterns) {
    const i = headers.findIndex((h, idx) => pattern.test(h) && !taken.includes(idx))
    if (i !== -1) return i
  }
  return null
}

// ---- Budget ----

export function guessBudgetMapping({ headers }) {
  const categoryCol = findColumn(headers, [/categor/i, /bucket/i, /envelope/i, /name/i, /item/i]) ?? (headers.length ? 0 : null)
  const amountCol =
    findColumn(headers, [/budget/i, /amount/i, /planned/i, /limit/i, /\$/], [categoryCol]) ??
    (headers.length > 1 ? (categoryCol === 0 ? 1 : 0) : null)
  return { categoryCol, amountCol }
}

const TOTAL_ROW = /^(grand\s+)?totals?:?$/i

// Rows without a name or a readable amount are skipped, as is a "Total" row.
// Repeated category names are merged into one bucket.
export function applyBudgetMapping({ rows }, { categoryCol, amountCol }) {
  const byName = new Map()
  let skipped = 0
  for (const row of rows) {
    const name = categoryCol != null ? (row[categoryCol] ?? '').trim() : ''
    const budget = amountCol != null ? parseAmount(row[amountCol]) : null
    if (!name || budget == null || TOTAL_ROW.test(name)) {
      skipped++
      continue
    }
    const existing = byName.get(name.toLowerCase())
    if (existing) existing.budget += budget
    else byName.set(name.toLowerCase(), { id: makeId(), name, budget })
  }
  return { buckets: [...byName.values()], skipped }
}

// ---- Transactions ----

// amountMode 'single': one signed column; spendingSign says which sign means money out.
// amountMode 'split': separate debit and credit columns.
export function guessTransactionMapping({ headers, rows }) {
  const dateCol = findColumn(headers, [/trans.*date/i, /^date$/i, /date/i])
  const descriptionCol = findColumn(headers, [/desc/i, /merchant/i, /payee/i, /^name$/i, /details/i, /memo/i])
  const hintCol = findColumn(headers, [/categor/i])
  const amountCol = findColumn(headers, [/^amount$/i, /amount/i])
  const debitCol = findColumn(headers, [/debit/i, /withdraw/i, /outflow/i])
  const creditCol = findColumn(headers, [/credit/i, /deposit/i, /inflow/i], [debitCol])
  const amountMode = amountCol == null && (debitCol != null || creditCol != null) ? 'split' : 'single'

  // Most rows in a statement are purchases, so the majority sign is the spending sign.
  let negatives = 0
  let positives = 0
  if (amountCol != null) {
    for (const row of rows) {
      const v = parseAmount(row[amountCol])
      if (v < 0) negatives++
      else if (v > 0) positives++
    }
  }

  return {
    dateCol,
    descriptionCol,
    hintCol,
    amountMode,
    amountCol,
    spendingSign: negatives > positives ? 'negative' : 'positive',
    debitCol,
    creditCol,
    excludeCredits: true,
  }
}

// Normalizes every row so spending is positive and money in (refunds, payments, income) is negative.
export function applyTransactionMapping({ rows }, mapping) {
  const transactions = []
  let skipped = 0
  rows.forEach((row, i) => {
    const amount = rowAmount(row, mapping)
    if (amount == null) {
      skipped++
      return
    }
    const rawDate = mapping.dateCol != null ? row[mapping.dateCol] ?? '' : ''
    transactions.push({
      id: `t${i}`,
      order: i,
      date: parseDate(rawDate),
      rawDate,
      description: (mapping.descriptionCol != null && row[mapping.descriptionCol]) || '(no description)',
      hint: (mapping.hintCol != null && row[mapping.hintCol]) || '',
      amount,
    })
  })
  return { transactions, skipped }
}

function rowAmount(row, mapping) {
  if (mapping.amountMode === 'split') {
    const debit = mapping.debitCol != null ? parseAmount(row[mapping.debitCol]) : null
    const credit = mapping.creditCol != null ? parseAmount(row[mapping.creditCol]) : null
    if (debit == null && credit == null) return null
    return Math.abs(debit ?? 0) - Math.abs(credit ?? 0)
  }
  if (mapping.amountCol == null) return null
  const value = parseAmount(row[mapping.amountCol])
  if (value == null) return null
  return mapping.spendingSign === 'negative' && value !== 0 ? -value : value
}

// Money-in rows start in Excluded; the user drags real refunds into their bucket.
export function defaultAssignments(transactions, excludeCredits) {
  if (!excludeCredits) return {}
  return Object.fromEntries(transactions.filter(t => t.amount < 0).map(t => [t.id, EXCLUDED]))
}
