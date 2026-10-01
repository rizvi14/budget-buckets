// Every transaction lives in exactly one place: unassigned, a bucket, or Excluded.
export const UNASSIGNED = 'unassigned'
export const EXCLUDED = 'excluded'

// An assignment pointing at a bucket that no longer exists counts as unassigned.
export function placeOf(assignments, bucketIds, txId) {
  const where = assignments[txId]
  if (where === EXCLUDED) return EXCLUDED
  if (where && bucketIds.has(where)) return where
  return UNASSIGNED
}

export function groupByPlace({ buckets, transactions, assignments }) {
  const bucketIds = new Set(buckets.map(b => b.id))
  const groups = { [UNASSIGNED]: [], [EXCLUDED]: [] }
  for (const b of buckets) groups[b.id] = []
  for (const t of transactions) groups[placeOf(assignments, bucketIds, t.id)].push(t)
  return groups
}

export function computeTotals(session) {
  const groups = groupByPlace(session)
  const sum = list => list.reduce((total, t) => total + t.amount, 0)

  const byBucket = {}
  let totalBudget = 0
  let totalAssigned = 0
  let overCount = 0
  let overAmount = 0
  for (const b of session.buckets) {
    const spent = sum(groups[b.id])
    const over = spent > b.budget
    byBucket[b.id] = { spent, remaining: b.budget - spent, over, count: groups[b.id].length }
    totalBudget += b.budget
    totalAssigned += spent
    if (over) {
      overCount++
      overAmount += spent - b.budget
    }
  }

  return {
    byBucket,
    totalBudget,
    totalAssigned,
    overCount,
    overAmount,
    unaccounted: sum(groups[UNASSIGNED]),
    unassignedCount: groups[UNASSIGNED].length,
    excluded: sum(groups[EXCLUDED]),
    excludedCount: groups[EXCLUDED].length,
  }
}
