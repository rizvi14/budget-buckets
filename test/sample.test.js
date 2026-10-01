import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sessionFromCsv } from '../src/lib/sample.js'
import { computeTotals, EXCLUDED } from '../src/lib/totals.js'

const read = name => readFileSync(new URL(`../public/samples/${name}`, import.meta.url), 'utf8')

describe('sample files', () => {
  const session = sessionFromCsv(read('sample-budget.csv'), read('sample-transactions.csv'), {})

  it('loads the budget without its Total row', () => {
    expect(session.buckets).toHaveLength(10)
    expect(computeTotals(session).totalBudget).toBe(367000)
  })

  it('loads every transaction with spending positive', () => {
    expect(session.transactions).toHaveLength(57)
    const rent = session.transactions.find(t => t.description === 'BILT RENT PAYMENT')
    expect(rent).toMatchObject({ amount: 185000, date: '2026-09-01', hint: 'Bills & Utilities' })
  })

  it('starts the payment, refund and statement credit in Excluded', () => {
    const excluded = session.transactions.filter(t => session.assignments[t.id] === EXCLUDED)
    expect(excluded.map(t => t.amount).sort((a, b) => a - b)).toEqual([-150000, -3499, -1000])
  })
})
