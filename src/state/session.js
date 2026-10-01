import { EXCLUDED } from '../lib/totals.js'

// assignments maps transaction id -> bucket id or EXCLUDED; a missing key means unassigned.
export const emptySession = {
  buckets: [],
  transactions: [],
  assignments: {},
  files: { budget: null, transactions: null },
}

const HISTORY_LIMIT = 100

export function initHistory(present = emptySession) {
  return { past: [], present, future: [] }
}

// Edits Ctrl+Z can take back. Imports and resets start a fresh history instead.
function applyEdit(session, action) {
  switch (action.type) {
    case 'assign': {
      const target = action.target ?? null
      const changed = action.ids.filter(id => (session.assignments[id] ?? null) !== target)
      if (!changed.length) return session
      const assignments = { ...session.assignments }
      for (const id of changed) {
        if (target === null) delete assignments[id]
        else assignments[id] = target
      }
      return { ...session, assignments }
    }
    case 'addBucket':
      return { ...session, buckets: [...session.buckets, action.bucket] }
    case 'updateBucket':
      return { ...session, buckets: session.buckets.map(b => (b.id === action.id ? { ...b, ...action.patch } : b)) }
    case 'deleteBucket': {
      const assignments = Object.fromEntries(Object.entries(session.assignments).filter(([, where]) => where !== action.id))
      return { ...session, buckets: session.buckets.filter(b => b.id !== action.id), assignments }
    }
    default:
      return session
  }
}

export function sessionReducer(state, action) {
  switch (action.type) {
    case 'undo':
      if (!state.past.length) return state
      return { past: state.past.slice(0, -1), present: state.past.at(-1), future: [state.present, ...state.future] }
    case 'redo':
      if (!state.future.length) return state
      return { past: [...state.past, state.present], present: state.future[0], future: state.future.slice(1) }
    case 'loadBudget':
      return initHistory(replaceBudget(state.present, action.buckets, action.fileName))
    case 'loadTransactions':
      return initHistory({
        ...state.present,
        transactions: action.transactions,
        assignments: action.assignments ?? {},
        files: { ...state.present.files, transactions: action.fileName },
      })
    case 'reset':
      return initHistory(action.session ?? emptySession)
    default: {
      const present = applyEdit(state.present, action)
      if (present === state.present) return state
      return { past: [...state.past, state.present].slice(-HISTORY_LIMIT), present, future: [] }
    }
  }
}

// A transaction stays put when the new budget has a bucket with the same name (ignoring case).
function replaceBudget(session, buckets, fileName) {
  const newIdByName = new Map(buckets.map(b => [b.name.toLowerCase(), b.id]))
  const oldNameById = new Map(session.buckets.map(b => [b.id, b.name.toLowerCase()]))
  const assignments = {}
  for (const [txId, where] of Object.entries(session.assignments)) {
    if (where === EXCLUDED) {
      assignments[txId] = where
      continue
    }
    const id = newIdByName.get(oldNameById.get(where))
    if (id) assignments[txId] = id
  }
  return { ...session, buckets, assignments, files: { ...session.files, budget: fileName } }
}
