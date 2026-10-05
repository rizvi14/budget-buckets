import { emptySession } from '../state/session.js'
import { makeId } from './id.js'
import { computeTotals } from './totals.js'

// The library is every saved month. A month is one budget + one statement + where each
// transaction ended up. `deleted` keeps tombstones so a restore can't resurrect a deleted month.

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const emptyLibrary = { version: 1, months: {}, currentId: null, deleted: {} }

// "2026-09": the calendar month most of the transactions fall in, or null without dates.
export function periodOf(transactions) {
  const counts = new Map()
  for (const t of transactions) {
    if (!t.date) continue
    const period = t.date.slice(0, 7)
    counts.set(period, (counts.get(period) ?? 0) + 1)
  }
  let best = null
  for (const [period, n] of counts) {
    const bestCount = counts.get(best) ?? 0
    if (n > bestCount || (n === bestCount && period > best)) best = period
  }
  return best
}

// "September 2026", or "Sep ’26" when short.
export function periodLabel(period, short = false) {
  if (!period) return null
  const [year, month] = period.split('-').map(Number)
  const name = MONTH_NAMES[month - 1]
  return short ? `${name.slice(0, 3)} ’${String(year).slice(2)}` : `${name} ${year}`
}

export function monthName(month) {
  return month.name || periodLabel(periodOf(month.session.transactions)) || 'New month'
}

// Chronological key: the statement's month, falling back to when the month was created.
export function monthSortKey(month) {
  return periodOf(month.session.transactions) ?? new Date(month.createdAt).toISOString().slice(0, 7)
}

export function createMonth(session = emptySession, name = null) {
  const now = Date.now()
  return { id: makeId(), name, createdAt: now, updatedAt: now, session }
}

// Same buckets and amounts, no transactions: the usual way to start the next month.
export function monthFromBudget(session) {
  return createMonth({
    ...emptySession,
    buckets: session.buckets.map(b => ({ ...b, id: makeId() })),
    files: { budget: session.files.budget, transactions: null },
  })
}

export function isEmptyMonth(month) {
  return month.session.buckets.length === 0 && month.session.transactions.length === 0
}

export function monthProgress(month) {
  const total = month.session.transactions.length
  return { total, sorted: total - computeTotals(month.session).unassignedCount }
}

// Newest first.
export function orderedMonths(library) {
  return Object.values(library.months).sort((a, b) => monthSortKey(b).localeCompare(monthSortKey(a)) || b.createdAt - a.createdAt)
}

export function addMonth(library, month) {
  return { ...library, months: { ...library.months, [month.id]: month }, currentId: month.id }
}

export function updateMonth(library, id, patch) {
  const month = library.months[id]
  if (!month) return library
  return { ...library, months: { ...library.months, [id]: { ...month, ...patch, updatedAt: Date.now() } } }
}

// Deleting the open month moves to the newest remaining one, or a fresh blank month.
export function removeMonth(library, id) {
  const months = { ...library.months }
  delete months[id]
  const next = { ...library, months, deleted: { ...library.deleted, [id]: Date.now() } }
  if (library.currentId !== id) return next
  return ensureCurrent({ ...next, currentId: null })
}

export function ensureCurrent(library) {
  if (library.currentId && library.months[library.currentId]) return library
  const newest = orderedMonths(library)[0]
  return newest ? { ...library, currentId: newest.id } : addMonth(library, createMonth())
}

export function isLibrary(value) {
  return (
    !!value &&
    typeof value === 'object' &&
    !!value.months &&
    typeof value.months === 'object' &&
    Object.values(value.months).every(
      m =>
        m?.id &&
        Array.isArray(m.session?.buckets) &&
        Array.isArray(m.session?.transactions) &&
        m.session.assignments &&
        typeof m.session.assignments === 'object',
    )
  )
}

// Combines two copies of the library (local + backup): for each month the most recently
// edited copy wins, and a month deleted after its last edit stays deleted.
export function mergeLibraries(base, incoming) {
  const deleted = { ...(base.deleted ?? {}) }
  for (const [id, at] of Object.entries(incoming.deleted ?? {})) deleted[id] = Math.max(deleted[id] ?? 0, at)

  const months = {}
  let added = 0
  let updated = 0
  const ids = new Set([...Object.keys(base.months), ...Object.keys(incoming.months)])
  for (const id of ids) {
    const mine = base.months[id]
    const theirs = incoming.months[id]
    const winner = !mine ? theirs : !theirs ? mine : (theirs.updatedAt ?? 0) > (mine.updatedAt ?? 0) ? theirs : mine
    if (deleted[id] && deleted[id] >= (winner.updatedAt ?? 0)) continue
    months[id] = winner
    if (!mine) added++
    else if (winner !== mine) updated++
  }

  const library = ensureCurrent({ ...emptyLibrary, ...base, months, deleted })
  return { library, added, updated }
}

// ---- History ----

// Buckets are matched across months by name (ignoring case), so a renamed bucket starts a new row.
export function buildHistory(library) {
  const months = orderedMonths(library)
    .filter(m => m.session.buckets.length > 0)
    .reverse()

  const columns = months.map(m => {
    const period = monthSortKey(m)
    return { id: m.id, label: monthName(m), short: m.name || periodLabel(period, true) }
  })

  const rows = new Map()
  // Newest month first, so today's bucket order and spelling lead.
  for (const m of [...months].reverse()) {
    for (const b of m.session.buckets) {
      const key = b.name.trim().toLowerCase()
      if (!rows.has(key)) rows.set(key, { key, name: b.name, cells: Array(months.length).fill(null) })
    }
  }

  const totals = months.map((m, i) => {
    const t = computeTotals(m.session)
    for (const b of m.session.buckets) {
      const row = rows.get(b.name.trim().toLowerCase())
      const { spent, count } = t.byBucket[b.id]
      const cell = row.cells[i]
      row.cells[i] = cell
        ? { budget: cell.budget + b.budget, spent: cell.spent + spent, count: cell.count + count }
        : { budget: b.budget, spent, count }
    }
    return {
      budget: t.totalBudget,
      spent: t.totalAssigned,
      unaccounted: t.unaccounted,
      unassignedCount: t.unassignedCount,
      count: m.session.transactions.length,
    }
  })

  return { columns, rows: [...rows.values()], totals }
}
