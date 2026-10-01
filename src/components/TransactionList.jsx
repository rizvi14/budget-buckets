import { useDroppable } from '@dnd-kit/core'
import { formatCents } from '../lib/money.js'
import { UNASSIGNED } from '../lib/totals.js'
import { SORT_OPTIONS } from '../lib/transactions.js'
import { cx, FileButton, inputClass, Kbd, primaryButtonClass } from './ui.jsx'

export default function TransactionList({ items, totals, hasTransactions, query, onQuery, sort, onSort, searchRef, renderRows, onImport, onSample }) {
  const { setNodeRef, isOver } = useDroppable({ id: UNASSIGNED })

  let body
  if (!hasTransactions) {
    body = (
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-sm text-zinc-500">
        <p>Import a bank or card export (CSV or XLSX) to start sorting.</p>
        <FileButton label="Import transactions" onFile={onImport} className={primaryButtonClass} />
        <button type="button" className="text-xs text-sky-600 underline-offset-2 hover:underline dark:text-sky-400" onClick={onSample}>
          or load the sample files
        </button>
      </div>
    )
  } else if (!items.length) {
    body = (
      <p className="px-6 py-12 text-center text-sm text-zinc-500">
        {query ? 'No unaccounted transactions match your search.' : 'Every transaction is accounted for.'}
      </p>
    )
  } else {
    body = renderRows(items)
  }

  return (
    <section
      ref={setNodeRef}
      className={cx(
        'flex min-h-[28rem] flex-col rounded-xl border bg-white transition-colors lg:min-h-0 dark:bg-zinc-900',
        isOver ? 'border-sky-500 ring-2 ring-sky-500/40' : 'border-zinc-200 dark:border-zinc-800',
      )}
    >
      <div className="space-y-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-semibold">Unaccounted</h2>
          <span className="text-sm text-zinc-500 tabular-nums">
            {totals.unassignedCount} · {formatCents(totals.unaccounted)}
          </span>
        </div>
        <div className="flex gap-2">
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={e => onQuery(e.target.value)}
            placeholder="Search (press /)"
            aria-label="Search unaccounted transactions"
            className={cx(inputClass, 'min-w-0 flex-1')}
          />
          <select value={sort} onChange={e => onSort(e.target.value)} aria-label="Sort" className={inputClass}>
            {SORT_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">{body}</div>
      <footer className="flex flex-wrap gap-x-3 gap-y-1 border-t border-zinc-200 px-3 py-2 text-[11px] text-zinc-500 dark:border-zinc-800">
        <span>
          <Kbd>Shift</Kbd>/<Kbd>Ctrl</Kbd>+click multi-select
        </span>
        <span>
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> move
        </span>
        <span>
          <Kbd>1</Kbd>–<Kbd>9</Kbd> assign
        </span>
        <span>
          <Kbd>X</Kbd> exclude
        </span>
        <span>
          <Kbd>Del</Kbd> unassign
        </span>
        <span>
          <Kbd>Ctrl</Kbd>+<Kbd>Z</Kbd> undo
        </span>
      </footer>
    </section>
  )
}
