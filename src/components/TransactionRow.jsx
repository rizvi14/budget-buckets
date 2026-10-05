import { useEffect, useRef } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { formatShortDate } from '../lib/dates.js'
import { formatCents } from '../lib/money.js'
import { GripIcon } from './icons.jsx'
import { cx } from './ui.jsx'

export default function TransactionRow({ tx, selected, focused, dimmed, onClick }) {
  const { attributes, listeners, setNodeRef } = useDraggable({ id: tx.id })
  const ref = useRef(null)

  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [focused])

  const moneyIn = tx.amount < 0
  return (
    <li
      ref={node => {
        setNodeRef(node)
        ref.current = node
      }}
      {...listeners}
      {...attributes}
      tabIndex={-1}
      onClick={onClick}
      title={tx.description}
      className={cx(
        'group flex cursor-grab items-center gap-2 rounded-lg border py-1.5 pr-2.5 pl-1 transition-colors active:cursor-grabbing',
        selected
          ? 'border-indigo-200 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/60'
          : 'border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800/60',
        focused && 'ring-2 ring-indigo-500 ring-inset',
        dimmed && 'opacity-40',
      )}
    >
      <GripIcon
        className={cx(
          'size-4 shrink-0 transition-colors',
          selected ? 'text-indigo-400' : 'text-slate-300 group-hover:text-slate-500 dark:text-slate-600 dark:group-hover:text-slate-400',
        )}
      />
      <span className="w-12 shrink-0 text-xs text-slate-500 tabular-nums dark:text-slate-400">{formatShortDate(tx.date) || tx.rawDate}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-slate-800 dark:text-slate-100">{tx.description}</span>
        {tx.hint && <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{tx.hint}</span>}
      </span>
      <span
        className={cx(
          'shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums',
          moneyIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100',
        )}
      >
        {formatCents(tx.amount)}
      </span>
    </li>
  )
}

export function DragChip({ transactions }) {
  const total = transactions.reduce((sum, t) => sum + t.amount, 0)
  return (
    <div className="inline-flex max-w-xs cursor-grabbing items-center gap-3 rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm shadow-2xl shadow-indigo-900/20 dark:border-indigo-700 dark:bg-slate-900">
      {transactions.length > 1 && (
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-xs font-bold text-white">{transactions.length}</span>
      )}
      <span className="truncate font-medium">{transactions.length === 1 ? transactions[0].description : 'transactions'}</span>
      <span className="shrink-0 font-semibold tabular-nums">{formatCents(total)}</span>
    </div>
  )
}
