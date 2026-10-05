import { describe, expect, it } from 'vitest'
import {
  addMonth,
  buildHistory,
  createMonth,
  emptyLibrary,
  ensureCurrent,
  mergeLibraries,
  monthFromBudget,
  monthName,
  orderedMonths,
  periodOf,
  removeMonth,
} from '../src/lib/library.js'
import { historyCsv } from '../src/lib/exportCsv.js'
import { EXCLUDED } from '../src/lib/totals.js'

const tx = (id, date, amount) => ({ id, date, rawDate: date, description: id, hint: '', amount, order: 0 })

function month(id, { period, buckets, assignments = {}, transactions, updatedAt = 1, name = null }) {
  return {
    id,
    name,
    createdAt: 1,
    updatedAt,
    session: {
      buckets,
      transactions: transactions ?? [tx(`${id}-t1`, `${period}-03`, 5000), tx(`${id}-t2`, `${period}-10`, 2500)],
      assignments,
      files: { budget: null, transactions: null },
    },
  }
}

const sep = month('sep', {
  period: '2026-09',
  buckets: [
    { id: 'g1', name: 'Groceries', budget: 6000 },
    { id: 'd1', name: 'Dining', budget: 2000 },
  ],
  assignments: { 'sep-t1': 'g1', 'sep-t2': 'd1' },
})
const oct = month('oct', {
  period: '2026-10',
  buckets: [
    { id: 'g2', name: 'groceries', budget: 6500 },
    { id: 'p2', name: 'Pets', budget: 3000 },
  ],
  assignments: { 'oct-t1': 'g2' },
})
const library = { ...emptyLibrary, months: { sep, oct }, currentId: 'oct' }

describe('months', () => {
  it('names a month after the calendar month most transactions fall in', () => {
    expect(periodOf([tx('a', '2026-08-31', 1), tx('b', '2026-09-01', 1), tx('c', '2026-09-02', 1)])).toBe('2026-09')
    expect(periodOf([tx('a', null, 1)])).toBeNull()
    expect(monthName(sep)).toBe('September 2026')
    expect(monthName({ ...sep, name: 'Trip month' })).toBe('Trip month')
    expect(monthName(createMonth())).toBe('New month')
  })

  it('orders newest first', () => {
    expect(orderedMonths(library).map(m => m.id)).toEqual(['oct', 'sep'])
  })

  it('starts a new month with the same buckets and no transactions', () => {
    const next = monthFromBudget(sep.session)
    expect(next.session.buckets.map(b => [b.name, b.budget])).toEqual([
      ['Groceries', 6000],
      ['Dining', 2000],
    ])
    expect(next.session.buckets[0].id).not.toBe('g1')
    expect(next.session.transactions).toEqual([])
  })

  it('deleting the open month opens the newest remaining one and leaves a tombstone', () => {
    const next = removeMonth(library, 'oct')
    expect(next.currentId).toBe('sep')
    expect(next.deleted.oct).toBeGreaterThan(0)
  })

  it('deleting the last month leaves a blank one open', () => {
    const only = addMonth(emptyLibrary, createMonth())
    const next = removeMonth(only, only.currentId)
    expect(Object.keys(next.months)).toHaveLength(1)
    expect(next.months[next.currentId].session.buckets).toEqual([])
  })

  it('ensureCurrent creates a month in an empty library', () => {
    const next = ensureCurrent(emptyLibrary)
    expect(next.months[next.currentId]).toBeTruthy()
  })
})

describe('mergeLibraries', () => {
  it('keeps the most recently edited copy of each month and adds missing ones', () => {
    const newerSep = { ...sep, updatedAt: 99, name: 'edited elsewhere' }
    const local = { ...emptyLibrary, months: { sep }, currentId: 'sep' }
    const backup = { ...emptyLibrary, months: { sep: newerSep, oct }, currentId: 'oct' }
    const { library: merged, added, updated } = mergeLibraries(local, backup)
    expect(merged.months.sep.name).toBe('edited elsewhere')
    expect(merged.months.oct).toBeTruthy()
    expect(merged.currentId).toBe('sep')
    expect([added, updated]).toEqual([1, 1])
  })

  it('does not bring back a month deleted after its last edit', () => {
    const local = { ...emptyLibrary, months: { oct }, currentId: 'oct', deleted: { sep: 50 } }
    const backup = { ...emptyLibrary, months: { sep, oct }, currentId: 'sep' }
    const { library: merged, added } = mergeLibraries(local, backup)
    expect(Object.keys(merged.months)).toEqual(['oct'])
    expect(added).toBe(0)
  })
})

describe('buildHistory', () => {
  const history = buildHistory(library)

  it('lays months out oldest to newest', () => {
    expect(history.columns.map(c => c.label)).toEqual(['September 2026', 'October 2026'])
  })

  it('matches buckets across months by name, ignoring case', () => {
    const groceries = history.rows.find(r => r.key === 'groceries')
    expect(groceries.name).toBe('groceries')
    expect(groceries.cells).toEqual([
      { budget: 6000, spent: 5000, count: 1 },
      { budget: 6500, spent: 5000, count: 1 },
    ])
    expect(history.rows.find(r => r.key === 'pets').cells[0]).toBeNull()
    expect(history.rows.find(r => r.key === 'dining').cells[1]).toBeNull()
  })

  it('totals each month, including what is still unaccounted', () => {
    expect(history.totals).toEqual([
      { budget: 8000, spent: 7500, unaccounted: 0, unassignedCount: 0, count: 2 },
      { budget: 9500, spent: 5000, unaccounted: 2500, unassignedCount: 1, count: 2 },
    ])
  })

  it('skips months without a budget', () => {
    const blank = month('blank', { period: '2026-11', buckets: [], assignments: {}, transactions: [] })
    expect(buildHistory({ ...library, months: { ...library.months, blank } }).columns).toHaveLength(2)
  })

  it('exports one row per bucket per month', () => {
    const csv = historyCsv(history).split('\r\n')
    expect(csv[0]).toBe('Month,Bucket,Budget,Spent,Remaining,Transactions')
    expect(csv).toContain('September 2026,Dining,20.00,25.00,-5.00,1')
    expect(csv).toHaveLength(5)
  })

  it('counts excluded rows as neither spent nor unaccounted', () => {
    const withExcluded = month('nov', {
      period: '2026-11',
      buckets: [{ id: 'x', name: 'Groceries', budget: 100 }],
      assignments: { 'nov-t1': EXCLUDED, 'nov-t2': 'x' },
    })
    const h = buildHistory({ ...emptyLibrary, months: { nov: withExcluded }, currentId: 'nov' })
    expect(h.totals[0]).toMatchObject({ spent: 2500, unaccounted: 0 })
  })
})
