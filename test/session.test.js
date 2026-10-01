import { describe, expect, it } from 'vitest'
import { initHistory, sessionReducer } from '../src/state/session.js'
import { computeTotals, EXCLUDED } from '../src/lib/totals.js'
import { nextSelection } from '../src/lib/selection.js'

const session = {
  buckets: [
    { id: 'food', name: 'Food', budget: 10000 },
    { id: 'fun', name: 'Fun', budget: 5000 },
  ],
  transactions: [
    { id: 't1', amount: 6000 },
    { id: 't2', amount: 7000 },
    { id: 't3', amount: -1500 },
    { id: 't4', amount: 2000 },
    { id: 't5', amount: -300000 },
  ],
  assignments: { t5: EXCLUDED },
  files: { budget: 'b.csv', transactions: 't.csv' },
}

const run = (state, ...actions) => actions.reduce(sessionReducer, state)

describe('computeTotals', () => {
  it('counts unassigned, bucketed and excluded money separately', () => {
    const totals = computeTotals({ ...session, assignments: { t1: 'food', t2: 'food', t3: 'food', t5: EXCLUDED } })
    expect(totals.byBucket.food).toEqual({ spent: 11500, remaining: -1500, over: true, count: 3 })
    expect(totals.byBucket.fun).toEqual({ spent: 0, remaining: 5000, over: false, count: 0 })
    expect(totals).toMatchObject({
      totalBudget: 15000,
      totalAssigned: 11500,
      overCount: 1,
      overAmount: 1500,
      unaccounted: 2000,
      unassignedCount: 1,
      excluded: -300000,
      excludedCount: 1,
    })
  })

  it('treats an assignment to a missing bucket as unassigned', () => {
    const totals = computeTotals({ ...session, assignments: { t1: 'gone' } })
    expect(totals.unassignedCount).toBe(5)
  })
})

describe('sessionReducer', () => {
  it('assigns, undoes and redoes', () => {
    let state = run(initHistory(session), { type: 'assign', ids: ['t1', 't2'], target: 'food' })
    expect(state.present.assignments).toMatchObject({ t1: 'food', t2: 'food' })

    state = run(state, { type: 'assign', ids: ['t2'], target: null })
    expect(state.present.assignments.t2).toBeUndefined()

    state = run(state, { type: 'undo' })
    expect(state.present.assignments.t2).toBe('food')
    state = run(state, { type: 'undo' }, { type: 'undo' })
    expect(state.present.assignments).toEqual({ t5: EXCLUDED })

    state = run(state, { type: 'redo' })
    expect(state.present.assignments).toMatchObject({ t1: 'food', t2: 'food' })
  })

  it('does not record a no-op move in history', () => {
    const start = initHistory(session)
    expect(run(start, { type: 'assign', ids: ['t5'], target: EXCLUDED })).toBe(start)
  })

  it('a new edit clears the redo stack', () => {
    const state = run(
      initHistory(session),
      { type: 'assign', ids: ['t1'], target: 'food' },
      { type: 'undo' },
      { type: 'assign', ids: ['t2'], target: 'fun' },
    )
    expect(state.future).toEqual([])
  })

  it('deleting a bucket returns its transactions to unassigned', () => {
    const state = run(initHistory(session), { type: 'assign', ids: ['t1'], target: 'food' }, { type: 'deleteBucket', id: 'food' })
    expect(state.present.buckets.map(b => b.id)).toEqual(['fun'])
    expect(state.present.assignments).toEqual({ t5: EXCLUDED })
  })

  it('replacing the budget keeps assignments whose bucket name still exists', () => {
    const state = run(
      initHistory(session),
      { type: 'assign', ids: ['t1'], target: 'food' },
      { type: 'assign', ids: ['t2'], target: 'fun' },
      {
        type: 'loadBudget',
        fileName: 'new.csv',
        buckets: [
          { id: 'food2', name: 'FOOD', budget: 20000 },
          { id: 'rent', name: 'Rent', budget: 150000 },
        ],
      },
    )
    expect(state.present.assignments).toEqual({ t1: 'food2', t5: EXCLUDED })
    expect(state.present.files.budget).toBe('new.csv')
    expect(state.past).toEqual([])
  })

  it('loading transactions replaces assignments and history', () => {
    const state = run(
      initHistory(session),
      { type: 'assign', ids: ['t1'], target: 'food' },
      { type: 'loadTransactions', fileName: 'oct.csv', transactions: [{ id: 't1', amount: 100 }], assignments: {} },
    )
    expect(state.present.assignments).toEqual({})
    expect(state.present.files).toEqual({ budget: 'b.csv', transactions: 'oct.csv' })
    expect(state.past).toEqual([])
  })
})

describe('nextSelection', () => {
  const ordered = ['a', 'b', 'c', 'd', 'e']
  const none = { ids: new Set(), anchor: null }
  const ids = s => [...s.ids].sort()

  it('click selects one, ctrl toggles, shift selects a range', () => {
    let s = nextSelection(none, 'b', ordered)
    expect(ids(s)).toEqual(['b'])
    s = nextSelection(s, 'd', ordered, { shift: true })
    expect(ids(s)).toEqual(['b', 'c', 'd'])
    s = nextSelection(s, 'a', ordered, { shift: true })
    expect(ids(s)).toEqual(['a', 'b'])
    s = nextSelection(s, 'e', ordered, { toggle: true })
    expect(ids(s)).toEqual(['a', 'b', 'e'])
    s = nextSelection(s, 'a', ordered, { toggle: true })
    expect(ids(s)).toEqual(['b', 'e'])
  })

  it('ctrl+shift adds a range to the selection', () => {
    let s = nextSelection(none, 'a', ordered)
    s = nextSelection(s, 'd', ordered, { toggle: true })
    s = nextSelection(s, 'e', ordered, { shift: true, toggle: true })
    expect(ids(s)).toEqual(['a', 'd', 'e'])
  })
})
