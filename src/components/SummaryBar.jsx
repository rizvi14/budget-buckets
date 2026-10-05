import { useAnimatedNumber } from '../hooks/useAnimatedNumber.js'
import { formatCents } from '../lib/money.js'
import BudgetBar from './BudgetBar.jsx'
import { AlertIcon, CheckCircleIcon, InboxIcon, TrendIcon, WalletIcon } from './icons.jsx'
import { cardClass, cx } from './ui.jsx'

const ACCENTS = {
  indigo: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300',
  emerald: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  rose: 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300',
  slate: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
}

const VALUE_TONES = {
  amber: 'text-amber-600 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
  emerald: 'text-emerald-600 dark:text-emerald-400',
}

export default function SummaryBar({ totals, transactionCount, bucketCount }) {
  const { totalBudget, totalAssigned, unaccounted, unassignedCount, overCount, overAmount } = totals
  const sorted = transactionCount - unassignedCount
  const pctUsed = totalBudget > 0 ? Math.round((totalAssigned / totalBudget) * 100) : null
  const allSorted = transactionCount > 0 && unassignedCount === 0

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat icon={<WalletIcon />} accent="indigo" label="Total budget" cents={totalBudget} detail={`${bucketCount} bucket${bucketCount === 1 ? '' : 's'}`} />
      <Stat
        icon={<TrendIcon />}
        accent="emerald"
        label="Spent in buckets"
        cents={totalAssigned}
        detail={pctUsed == null ? 'No budget yet' : `${pctUsed}% of budget`}
      >
        <BudgetBar spent={totalAssigned} budget={totalBudget} className="mt-2" />
      </Stat>
      <Stat
        icon={allSorted ? <CheckCircleIcon /> : <InboxIcon />}
        accent={allSorted ? 'emerald' : unassignedCount ? 'amber' : 'slate'}
        tone={allSorted ? 'emerald' : unassignedCount ? 'amber' : null}
        label="Unaccounted"
        cents={unaccounted}
        detail={transactionCount ? `${sorted} of ${transactionCount} sorted` : 'No transactions yet'}
      >
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
          <div
            className={cx('h-full rounded-full transition-[width] duration-500 ease-out', allSorted ? 'bg-emerald-500' : 'bg-indigo-500')}
            style={{ width: `${transactionCount ? (sorted / transactionCount) * 100 : 0}%` }}
          />
        </div>
      </Stat>
      <Stat
        icon={overCount ? <AlertIcon /> : <CheckCircleIcon />}
        accent={overCount ? 'rose' : 'slate'}
        tone={overCount ? 'rose' : null}
        label="Over budget"
        value={overCount ? `${overCount} bucket${overCount === 1 ? '' : 's'}` : 'None'}
        detail={overCount ? `+${formatCents(overAmount)} over in total` : 'Every bucket is within budget'}
      />
    </section>
  )
}

function Stat({ icon, accent, label, cents = 0, value, tone, detail, children }) {
  const animated = useAnimatedNumber(cents)
  return (
    <div className={cx(cardClass, 'min-w-0 px-4 py-3')}>
      <div className="flex items-center gap-2">
        <span className={cx('grid size-6 shrink-0 place-items-center rounded-md', ACCENTS[accent])}>{icon}</span>
        <span className="truncate text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{label}</span>
      </div>
      <div className={cx('mt-1.5 truncate text-2xl font-semibold', VALUE_TONES[tone])}>{value ?? formatCents(animated)}</div>
      {children}
      {detail && <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{detail}</div>}
    </div>
  )
}
