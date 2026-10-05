import { useMemo, useState } from 'react'
import { buildHistory } from '../lib/library.js'
import { formatCents } from '../lib/money.js'
import { DownloadIcon, TrendIcon } from './icons.jsx'
import TrendChart from './TrendChart.jsx'
import { buttonClass, cardClass, cx } from './ui.jsx'

const TOTAL = '__total'

// Diverging tint around the budget: blue the further under, rose the further over,
// neutral close to 100%. The cell text always states the number, so color is never alone.
function cellTone(cell) {
  if (!cell) return ''
  if (cell.budget <= 0) return cell.spent > 0 ? 'bg-rose-100 dark:bg-rose-950/60' : ''
  const ratio = cell.spent / cell.budget
  if (ratio > 1.25) return 'bg-rose-200/80 dark:bg-rose-900/60'
  if (ratio > 1.1) return 'bg-rose-100 dark:bg-rose-950/60'
  if (ratio > 1) return 'bg-rose-50 dark:bg-rose-950/30'
  if (ratio >= 0.85) return ''
  if (ratio >= 0.5) return 'bg-sky-50 dark:bg-sky-950/30'
  return 'bg-sky-100/80 dark:bg-sky-950/60'
}

export default function HistoryView({ library, onOpenMonth, onExportHistory, onExportAllTransactions }) {
  const history = useMemo(() => buildHistory(library), [library])
  const [selected, setSelected] = useState(TOTAL)
  const { columns, rows, totals } = history

  if (!columns.length) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <TrendIcon className="mx-auto size-10 text-indigo-400" />
        <h1 className="mt-4 text-xl font-semibold">No history yet</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Every month you sort is saved here automatically. Once you have a month with a budget, you’ll see spending against budget for
          each bucket, month by month.
        </p>
      </div>
    )
  }

  const row = rows.find(r => r.key === selected)
  const cells = row ? row.cells : totals
  const points = columns.map((c, i) => ({
    key: c.id,
    label: c.short,
    fullLabel: c.label,
    spent: cells[i] ? cells[i].spent : null,
    budget: cells[i] ? cells[i].budget : null,
  }))
  const title = row ? row.name : 'All buckets'

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">History</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {columns.length} month{columns.length === 1 ? '' : 's'} · budget vs. spent for every bucket. Click a row to chart it, or a month to open it.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass} onClick={onExportHistory}>
            <DownloadIcon /> History CSV
          </button>
          <button type="button" className={buttonClass} onClick={onExportAllTransactions}>
            <DownloadIcon /> All transactions CSV
          </button>
        </div>
      </div>

      <section className={cx(cardClass, 'p-4')}>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-semibold">
            {title} <span className="font-normal text-slate-500">· spent per month</span>
          </h2>
          <Legend />
        </div>
        <TrendChart points={points} />
      </section>

      <section className={cx(cardClass, 'overflow-hidden')}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="font-semibold">By bucket</h2>
          <TintKey />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-2 font-semibold dark:bg-slate-800">Bucket</th>
                {columns.map(c => (
                  <th key={c.id} className="px-3 py-2 text-right font-semibold">
                    <button type="button" className="whitespace-nowrap hover:text-indigo-600 hover:underline dark:hover:text-indigo-400" onClick={() => onOpenMonth(c.id)} title={`Open ${c.label}`}>
                      {c.label}
                    </button>
                  </th>
                ))}
                <th className="px-4 py-2 text-right font-semibold whitespace-nowrap">Monthly avg.</th>
              </tr>
            </thead>
            <tbody>
              <HistoryRow
                name="All buckets"
                cells={totals}
                selected={selected === TOTAL}
                onSelect={() => setSelected(TOTAL)}
                strong
              />
              {rows.map(r => (
                <HistoryRow key={r.key} name={r.name} cells={r.cells} selected={selected === r.key} onSelect={() => setSelected(r.key)} />
              ))}
              {totals.some(t => t.unassignedCount > 0) && (
                <tr className="border-t border-slate-200 text-amber-800 dark:border-slate-800 dark:text-amber-300">
                  <th scope="row" className="sticky left-0 bg-amber-50 px-4 py-2 text-left font-medium dark:bg-slate-900">
                    Still unaccounted
                  </th>
                  {totals.map((t, i) => (
                    <td key={columns[i].id} className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                      {t.unassignedCount ? `${formatCents(t.unaccounted)} · ${t.unassignedCount}` : '—'}
                    </td>
                  ))}
                  <td />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function HistoryRow({ name, cells, selected, onSelect, strong = false }) {
  const present = cells.filter(Boolean)
  const average = present.length ? Math.round(present.reduce((s, c) => s + c.spent, 0) / present.length) : null
  return (
    <tr
      onClick={onSelect}
      aria-selected={selected}
      className={cx(
        'cursor-pointer border-t border-slate-200 transition-colors dark:border-slate-800',
        selected ? 'outline-2 -outline-offset-2 outline-indigo-500' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40',
      )}
    >
      <th
        scope="row"
        className={cx(
          'sticky left-0 z-10 max-w-56 truncate px-4 py-2 text-left',
          strong ? 'font-semibold' : 'font-medium',
          selected ? 'bg-indigo-50 dark:bg-indigo-950' : 'bg-white dark:bg-slate-900',
        )}
        title={name}
      >
        {name}
      </th>
      {cells.map((cell, i) => (
        <td key={i} className={cx('px-3 py-2 text-right align-top whitespace-nowrap', cellTone(cell))}>
          {cell ? (
            <>
              <span className="block font-semibold tabular-nums">{formatCents(cell.spent)}</span>
              <span className={cx('block text-xs tabular-nums', cell.spent > cell.budget ? 'font-medium text-rose-700 dark:text-rose-300' : 'text-slate-500 dark:text-slate-400')}>
                {cell.spent > cell.budget ? `▲ ${formatCents(cell.spent - cell.budget)} over` : `of ${formatCents(cell.budget)}`}
              </span>
            </>
          ) : (
            <span className="text-slate-300 dark:text-slate-600">—</span>
          )}
        </td>
      ))}
      <td className="px-4 py-2 text-right align-top whitespace-nowrap text-slate-600 tabular-nums dark:text-slate-300">
        {average == null ? '—' : formatCents(average)}
      </td>
    </tr>
  )
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm bg-[#2a78d6] dark:bg-[#3987e5]" /> Spent
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm bg-[#d03b3b] dark:bg-[#e66767]" /> Spent, over budget
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-3.5 rounded-full bg-[#52514e] dark:bg-slate-300" /> Budget
      </span>
    </div>
  )
}

function TintKey() {
  const swatch = 'h-3 w-5 rounded-sm border border-slate-200 dark:border-slate-700'
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
      <span className="flex items-center gap-1.5">
        <span className={cx(swatch, 'bg-sky-100/80 dark:bg-sky-950/60')} /> Well under
      </span>
      <span className="flex items-center gap-1.5">
        <span className={cx(swatch, 'bg-white dark:bg-slate-900')} /> Near budget
      </span>
      <span className="flex items-center gap-1.5">
        <span className={cx(swatch, 'bg-rose-200/80 dark:bg-rose-900/60')} /> Over
      </span>
    </div>
  )
}
