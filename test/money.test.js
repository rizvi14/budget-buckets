import { describe, expect, it } from 'vitest'
import { formatCents, parseAmount } from '../src/lib/money.js'
import { parseDate } from '../src/lib/dates.js'

describe('parseAmount', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['$1,234.56', 123456],
    ['-45.12', -4512],
    ['-$45.12', -4512],
    ['$-45.12', -4512],
    ['(45.12)', -4512],
    ['($1,000.00)', -100000],
    ['45.12-', -4512],
    ['+3.00', 300],
    ['−10.00', -1000],
    [' 7.10 ', 710],
    ['.99', 99],
    [0.1 + 0.2, 30],
    ['-0.00', 0],
  ])('%s -> %s cents', (input, cents) => {
    expect(parseAmount(input)).toBe(cents)
  })

  it.each(['', '   ', 'abc', '1.2.3', '12 CR', null, undefined, NaN])('rejects %s', input => {
    expect(parseAmount(input)).toBeNull()
  })
})

describe('formatCents', () => {
  it('formats USD', () => {
    expect(formatCents(123456)).toBe('$1,234.56')
    expect(formatCents(-3499)).toBe('-$34.99')
  })
})

describe('parseDate', () => {
  it.each([
    ['2026-09-03', '2026-09-03'],
    ['9/3/2026', '2026-09-03'],
    ['09/03/26', '2026-09-03'],
    ['Sep 3, 2026', '2026-09-03'],
  ])('%s -> %s', (input, iso) => {
    expect(parseDate(input)).toBe(iso)
  })

  it('returns null for junk', () => {
    expect(parseDate('')).toBeNull()
    expect(parseDate('Groceries')).toBeNull()
    expect(parseDate('13/45/2026')).toBeNull()
  })
})
