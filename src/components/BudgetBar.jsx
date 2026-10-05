import { cx } from './ui.jsx'

// Under budget the track is the budget. Over budget the track stretches to the spent
// amount: the budgeted part goes pale, the overage is solid rose, and a tick marks 100%.
export default function BudgetBar({ spent, budget, className }) {
  const used = Math.max(0, spent)
  const scale = Math.max(used, budget, 1)
  const over = used > budget
  const withinPct = (Math.min(used, budget) / scale) * 100
  const overPct = (Math.max(0, used - budget) / scale) * 100
  const budgetPct = (budget / scale) * 100
  const ratio = budget > 0 ? used / budget : 0

  return (
    <div
      className={cx('relative h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800', className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={budget / 100}
      aria-valuenow={used / 100}
    >
      <div
        className={cx(
          'absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-500 ease-out',
          over ? 'bg-rose-200 dark:bg-rose-900' : ratio >= 0.9 ? 'bg-amber-400' : 'bg-emerald-500',
        )}
        style={{ width: `${withinPct}%` }}
      />
      <div
        className="absolute inset-y-0 rounded-r-full bg-rose-500 transition-[left,width] duration-500 ease-out"
        style={{ left: `${budgetPct}%`, width: `${overPct}%` }}
      />
      {over && budget > 0 && (
        <div className="absolute inset-y-0 w-0.5 bg-slate-900 dark:bg-white" style={{ left: `calc(${budgetPct}% - 1px)` }} />
      )}
    </div>
  )
}
