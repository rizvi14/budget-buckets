import { parseCsvText } from './readFile.js'
import {
  applyBudgetMapping,
  applyTransactionMapping,
  defaultAssignments,
  guessBudgetMapping,
  guessTransactionMapping,
  toTable,
} from './mapping.js'

export const SAMPLE_FILES = { budget: 'sample-budget.csv', transactions: 'sample-transactions.csv' }

// Builds a session straight from CSV text using the guessed column mappings.
export function sessionFromCsv(budgetText, transactionsText, files) {
  const budgetTable = toTable(parseCsvText(budgetText))
  const { buckets } = applyBudgetMapping(budgetTable, guessBudgetMapping(budgetTable))
  const txTable = toTable(parseCsvText(transactionsText))
  const mapping = guessTransactionMapping(txTable)
  const { transactions } = applyTransactionMapping(txTable, mapping)
  return { buckets, transactions, assignments: defaultAssignments(transactions, mapping.excludeCredits), files }
}

export async function loadSampleSession() {
  const fetchText = async name => {
    const res = await fetch(`${import.meta.env.BASE_URL}samples/${name}`)
    if (!res.ok) throw new Error(`Couldn't load ${name}`)
    return res.text()
  }
  const [budgetText, transactionsText] = await Promise.all([fetchText(SAMPLE_FILES.budget), fetchText(SAMPLE_FILES.transactions)])
  return sessionFromCsv(budgetText, transactionsText, { ...SAMPLE_FILES })
}
