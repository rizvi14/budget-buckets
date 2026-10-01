import { useEffect, useRef } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { formatShortDate } from '../lib/dates.js'
import { formatCents } from '../lib/money.js'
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
      className={cx(
        'flex cursor-grab items-center gap-3 rounded-md px-2 py-1.5 transition-colors active:cursor-grabbing',
        selected ? 'bg-sky-100 dark:bg-sky-900/50' : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/70',
        focused && 'ring-2 ring-sky-500 ring-inset',
        dimmed && 'opacity-40',
      )}
    >
      <span className="w-12 shrink-0 text-xs text-zinc-500 tabular-nums">{formatShortDate(tx.date) || tx.rawDate}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{tx.description}</span>
        {tx.hint && <span className="block truncate text-[11px] text-zinc-500">{tx.hint}</span>}
      </span>
      <span className={cx('shrink-0 text-sm font-medium tabular-nums', moneyIn && 'text-emerald-600 dark:text-emerald-400')}>
        {formatCents(tx.amount)}
      </span>
    </li>
  )
}

export function DragChip({ transactions }) {
  const total = transactions.reduce((sum, t) => sum + t.amount, 0)
  return (
    <div className="inline-flex max-w-xs cursor-grabbing items-center gap-3 rounded-lg border border-sky-400 bg-white px-3 py-2 text-sm shadow-xl dark:bg-zinc-900">
      <span className="truncate font-medium">
        {transactions.length === 1 ? transactions[0].description : `${transactions.length} transactions`}
      </span>
      <span className="shrink-0 tabular-nums">{formatCents(total)}</span>
    </div>
  )
}
