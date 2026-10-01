import { useAnimatedNumber } from '../hooks/useAnimatedNumber.js'
import { formatCents } from '../lib/money.js'
import BudgetBar from './BudgetBar.jsx'
import { cx } from './ui.jsx'

const TONES = {
  good: 'text-emerald-600 dark:text-emerald-400',
  warn: 'text-amber-600 dark:text-amber-400',
  bad: 'text-red-600 dark:text-red-400',
}

export default function SummaryBar({ totals, hasTransactions }) {
  const { totalBudget, totalAssigned, unaccounted, unassignedCount, overCount, overAmount } = totals
  const pctUsed = totalBudget > 0 ? Math.round((totalAssigned / totalBudget) * 100) : null

  return (
    <section className="sticky top-0 z-10 grid grid-cols-2 gap-px border-b border-zinc-200 bg-zinc-200 md:grid-cols-4 dark:border-zinc-800 dark:bg-zinc-800">
      <Stat label="Total budget" cents={totalBudget} />
      <Stat label="Assigned to buckets" cents={totalAssigned} detail={pctUsed == null ? null : `${pctUsed}% of budget`}>
        <BudgetBar spent={totalAssigned} budget={totalBudget} className="mt-1.5" />
      </Stat>
      <Stat
        label="Unaccounted"
        cents={unaccounted}
        tone={unassignedCount ? 'warn' : hasTransactions ? 'good' : null}
        detail={
          unassignedCount
            ? `${unassignedCount} transaction${unassignedCount === 1 ? '' : 's'} left to sort`
            : hasTransactions
              ? 'Everything is accounted for'
              : 'No transactions loaded'
        }
      />
      <Stat
        label="Over budget"
        value={overCount ? `${overCount} bucket${overCount === 1 ? '' : 's'}` : 'None'}
        tone={overCount ? 'bad' : null}
        detail={overCount ? `+${formatCents(overAmount)} over in total` : 'Every bucket is within budget'}
      />
    </section>
  )
}

function Stat({ label, cents = 0, value, tone, detail, children }) {
  const animated = useAnimatedNumber(cents)
  return (
    <div className="bg-white px-4 py-3 dark:bg-zinc-900">
      <div className="text-xs font-medium tracking-wide text-zinc-500 uppercase">{label}</div>
      <div className={cx('text-2xl font-semibold tabular-nums', TONES[tone])}>{value ?? formatCents(animated)}</div>
      {children}
      {detail && <div className="mt-1 text-xs text-zinc-500">{detail}</div>}
    </div>
  )
}
