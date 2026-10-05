import { useDroppable } from '@dnd-kit/core'
import { formatCents } from '../lib/money.js'
import { UNASSIGNED } from '../lib/totals.js'
import { SORT_OPTIONS } from '../lib/transactions.js'
import { CheckCircleIcon, HelpIcon, InboxIcon, SearchIcon } from './icons.jsx'
import { cardClass, cx, iconButtonClass, inputClass, Kbd } from './ui.jsx'

export default function TransactionList({ items, totals, query, onQuery, sort, onSort, searchRef, renderRows, onShowShortcuts }) {
  const { setNodeRef, isOver } = useDroppable({ id: UNASSIGNED })
  const done = totals.unassignedCount === 0

  return (
    <section
      ref={setNodeRef}
      aria-label="Unaccounted transactions"
      className={cx(
        cardClass,
        'flex min-h-[28rem] flex-col overflow-hidden transition-shadow lg:min-h-0',
        isOver && 'ring-2 ring-indigo-500/50',
      )}
    >
      <div
        className={cx(
          'space-y-2.5 border-b px-3 pt-3 pb-3',
          done
            ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30'
            : 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20',
        )}
      >
        <div className="flex items-center gap-2">
          <span
            className={cx(
              'grid size-7 shrink-0 place-items-center rounded-lg',
              done ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/70 dark:text-amber-300',
            )}
          >
            {done ? <CheckCircleIcon /> : <InboxIcon />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate leading-tight font-semibold">Unaccounted</h2>
            <p className="truncate text-xs text-slate-600 dark:text-slate-400">
              {totals.unassignedCount} left · {formatCents(totals.unaccounted)}
            </p>
          </div>
          <button type="button" className={iconButtonClass} onClick={onShowShortcuts} title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">
            <HelpIcon />
          </button>
        </div>
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={e => onQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search unaccounted transactions"
              className={cx(inputClass, 'w-full pl-8')}
            />
          </label>
          <select value={sort} onChange={e => onSort(e.target.value)} aria-label="Sort" className={cx(inputClass, 'max-w-[45%] min-w-0')}>
            {SORT_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {items.length ? (
          renderRows(items)
        ) : (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            {query ? (
              <p className="text-sm text-slate-500">No unaccounted transactions match “{query}”.</p>
            ) : (
              <>
                <CheckCircleIcon className="size-8 text-emerald-500" />
                <p className="font-medium">Every transaction is accounted for</p>
                <p className="text-sm text-slate-500">Drag one back here if it landed in the wrong bucket.</p>
              </>
            )}
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200 px-3 py-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="flex items-center gap-1 whitespace-nowrap">
          <Kbd>Shift</Kbd>/<Kbd>Ctrl</Kbd> click to pick several
        </span>
        <span className="flex items-center gap-1 whitespace-nowrap">
          <Kbd>1</Kbd>–<Kbd>9</Kbd> to send
        </span>
        <span className="flex items-center gap-1 whitespace-nowrap">
          <Kbd>?</Kbd> all shortcuts
        </span>
      </footer>
    </section>
  )
}
