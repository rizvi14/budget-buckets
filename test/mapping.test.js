import { describe, expect, it } from 'vitest'
import {
  applyBudgetMapping,
  applyTransactionMapping,
  defaultAssignments,
  guessBudgetMapping,
  guessTransactionMapping,
  toTable,
} from '../src/lib/mapping.js'
import { EXCLUDED } from '../src/lib/totals.js'

describe('toTable', () => {
  it('names blank headers and pads to the widest row', () => {
    const table = toTable([['Date', ''], ['1/1/2026', 'x', 'extra']])
    expect(table.headers).toEqual(['Date', 'Column 2', 'Column 3'])
    expect(table.rows).toHaveLength(1)
  })
})

describe('budget mapping', () => {
  const table = toTable([
    ['Budget Category', 'Amount'],
    ['Groceries', '$600'],
    ['Dining', '250'],
    ['groceries', '50'],
    ['', '10'],
    ['Fun', 'n/a'],
    ['Total', '910'],
  ])

  it('guesses category and amount columns', () => {
    expect(guessBudgetMapping(table)).toEqual({ categoryCol: 0, amountCol: 1 })
  })

  it('merges repeated names and skips blank, unreadable and total rows', () => {
    const { buckets, skipped } = applyBudgetMapping(table, guessBudgetMapping(table))
    expect(buckets.map(b => [b.name, b.budget])).toEqual([
      ['Groceries', 65000],
      ['Dining', 25000],
    ])
    expect(skipped).toBe(3)
  })
})

describe('transaction mapping', () => {
  it('reads a single signed column where spending is negative', () => {
    const table = toTable([
      ['Transaction Date', 'Post Date', 'Description', 'Category', 'Amount'],
      ['09/02/2026', '09/03/2026', 'TRADER JOES', 'Groceries', '-84.37'],
      ['09/03/2026', '09/04/2026', 'NETFLIX', 'Entertainment', '-15.49'],
      ['09/15/2026', '09/16/2026', 'AMAZON RETURN', 'Shopping', '34.99'],
    ])
    const mapping = guessTransactionMapping(table)
    expect(mapping).toMatchObject({ dateCol: 0, descriptionCol: 2, hintCol: 3, amountMode: 'single', amountCol: 4, spendingSign: 'negative' })

    const { transactions, skipped } = applyTransactionMapping(table, mapping)
    expect(skipped).toBe(0)
    expect(transactions.map(t => t.amount)).toEqual([8437, 1549, -3499])
    expect(transactions[0]).toMatchObject({ date: '2026-09-02', description: 'TRADER JOES', hint: 'Groceries' })
  })

  it('reads a single column where spending is positive', () => {
    const table = toTable([
      ['Date', 'Payee', 'Amount'],
      ['2026-09-01', 'Rent', '1850'],
      ['2026-09-02', 'Coffee', '5.50'],
      ['2026-09-03', 'Refund', '-20'],
    ])
    const mapping = guessTransactionMapping(table)
    expect(mapping.spendingSign).toBe('positive')
    expect(applyTransactionMapping(table, mapping).transactions.map(t => t.amount)).toEqual([185000, 550, -2000])
  })

  it('reads separate debit and credit columns', () => {
    const table = toTable([
      ['Date', 'Details', 'Debit', 'Credit'],
      ['9/1/26', 'Rent', '1850.00', ''],
      ['9/2/26', 'Paycheck', '', '3000.00'],
      ['9/3/26', 'Coffee', '-5.50', ''],
      ['9/4/26', 'Memo only', '', ''],
    ])
    const mapping = guessTransactionMapping(table)
    expect(mapping).toMatchObject({ amountMode: 'split', debitCol: 2, creditCol: 3, descriptionCol: 1 })

    const { transactions, skipped } = applyTransactionMapping(table, mapping)
    expect(transactions.map(t => t.amount)).toEqual([185000, -300000, 550])
    expect(skipped).toBe(1)
  })

  it('starts money-in rows in Excluded only when asked', () => {
    const transactions = [
      { id: 'a', amount: 500 },
      { id: 'b', amount: -3499 },
    ]
    expect(defaultAssignments(transactions, true)).toEqual({ b: EXCLUDED })
    expect(defaultAssignments(transactions, false)).toEqual({})
  })
})
