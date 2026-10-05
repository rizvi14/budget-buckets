import { useEffect, useRef, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { useAnimatedNumber, useChangeCount } from '../hooks/useAnimatedNumber.js'
import { formatCents, parseAmount } from '../lib/money.js'
import { EXCLUDED } from '../lib/totals.js'
import BudgetBar from './BudgetBar.jsx'
import { ChevronDownIcon, PlusIcon, TrashIcon, XIcon } from './icons.jsx'
import { buttonClass, cx, iconButtonClass, inputClass, Kbd } from './ui.jsx'

export const NOT_SPENDING = 'Not spending'

export default function BucketGrid({
  buckets,
  totals,
  places,
  expandedId,
  newBucketId,
  showTip,
  onDismissTip,
  onToggle,
  renderRows,
  onAddBucket,
  onUpdateBucket,
  onDeleteBucket,
}) {
  return (
    <section aria-label="Buckets" className="flex flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          Buckets <span className="font-normal text-slate-500">· {buckets.length}</span>
        </h2>
        <button type="button" className={buttonClass} onClick={onAddBucket}>
          <PlusIcon /> Add bucket
        </button>
      </div>

      {showTip && (
        <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100">
          <span className="min-w-0 flex-1 leading-6">
            <strong className="font-semibold">How it works:</strong> drag a transaction from the left onto the bucket it belongs to, or
            click it and press the bucket’s number (<Kbd>1</Kbd>–<Kbd>9</Kbd>). Click a bucket to see or move what’s in it.
          </span>
          <button type="button" className={cx(iconButtonClass, 'size-7 shrink-0')} onClick={onDismissTip} aria-label="Dismiss tip">
            <XIcon />
          </button>
        </div>
      )}

      {buckets.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 px-6 py-8 text-center text-sm text-slate-500 dark:border-slate-700">
          No buckets yet. Add one for each kind of spending you want to track.
        </p>
      )}

      <div className="grid grid-cols-[repeat(auto-fill,minmax(14.5rem,1fr))] gap-3 pb-4">
        {buckets.map((bucket, i) => {
          const t = totals.byBucket[bucket.id]
          return (
            <BucketCard
              key={bucket.id}
              dropId={bucket.id}
              shortcut={i < 9 ? String(i + 1) : null}
              name={bucket.name}
              spent={t.spent}
              budget={bucket.budget}
              count={t.count}
              expanded={expandedId === bucket.id}
              onToggle={() => onToggle(bucket.id)}
            >
              <BucketEditor
                bucket={bucket}
                count={t.count}
                autoFocus={bucket.id === newBucketId}
                onUpdate={patch => onUpdateBucket(bucket.id, patch)}
                onDelete={() => onDeleteBucket(bucket.id)}
              />
              {renderRows(places[bucket.id])}
            </BucketCard>
          )
        })}
        <BucketCard
          dropId={EXCLUDED}
          shortcut="X"
          name={NOT_SPENDING}
          excluded
          spent={totals.excluded}
          count={totals.excludedCount}
          expanded={expandedId === EXCLUDED}
          onToggle={() => onToggle(EXCLUDED)}
        >
          <p className="mb-2 text-xs leading-5 text-slate-600 dark:text-slate-400">
            Card payments, transfers and income. They don’t count toward any bucket and aren’t unaccounted. Money coming in starts here;
            drag a real refund onto the bucket it belongs to and it lowers that bucket’s total.
          </p>
          {renderRows(places[EXCLUDED])}
        </BucketCard>
      </div>
    </section>
  )
}

function BucketCard({ dropId, shortcut, name, spent, budget = 0, count, excluded = false, expanded, onToggle, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: dropId })
  const shown = useAnimatedNumber(spent)
  const flashKey = useChangeCount(spent)
  const over = !excluded && spent > budget
  const empty = count === 0

  let status = null
  if (excluded) status = empty ? 'Payments, transfers, income' : `${count} item${count === 1 ? '' : 's'} set aside`
  else if (over) status = `+${formatCents(spent - budget)} over`
  else if (!empty) status = `${formatCents(budget - spent)} left`

  return (
    <div
      ref={setNodeRef}
      className={cx(
        'relative rounded-xl border p-3.5 shadow-sm transition-colors',
        expanded && 'col-span-full',
        isOver
          ? 'border-indigo-400 bg-indigo-50 ring-2 ring-indigo-500/40 dark:border-indigo-600 dark:bg-indigo-950/50'
          : excluded
            ? 'border-dashed border-slate-300 bg-slate-50 shadow-none dark:border-slate-700 dark:bg-slate-900/50'
            : over
              ? 'border-rose-300 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30'
              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900',
      )}
    >
      {flashKey > 0 && <span key={flashKey} className={cx('flash pointer-events-none absolute inset-0 rounded-xl', over && 'flash-bad')} />}
      <button type="button" onClick={onToggle} aria-expanded={expanded} className="flex w-full flex-col gap-2 text-left">
        <span className="flex w-full items-center gap-2">
          {shortcut && <Kbd>{shortcut}</Kbd>}
          <span className="min-w-0 flex-1 truncate font-semibold" title={name}>
            {name}
          </span>
          {!empty && (
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
              {count}
            </span>
          )}
          <ChevronDownIcon className={cx('size-4 shrink-0 text-slate-400 transition-transform', expanded && 'rotate-180')} />
        </span>

        {empty && !excluded ? (
          <span className="flex flex-wrap items-baseline gap-x-1.5 text-sm text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">{formatCents(budget)}</span> budget
          </span>
        ) : (
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className={cx('text-xl font-semibold whitespace-nowrap', over && 'text-rose-600 dark:text-rose-400')}>{formatCents(shown)}</span>
            {!excluded && <span className="text-sm whitespace-nowrap text-slate-500 dark:text-slate-400">of {formatCents(budget)}</span>}
          </span>
        )}

        {!excluded && !empty && <BudgetBar spent={spent} budget={budget} />}
        {status && (
          <span className={cx('truncate text-xs', over ? 'font-semibold text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400')}>
            {status}
          </span>
        )}
      </button>
      {expanded && <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-700">{children}</div>}
    </div>
  )
}

function BucketEditor({ bucket, count, autoFocus, onUpdate, onDelete }) {
  const [name, setName] = useState(bucket.name)
  const [budget, setBudget] = useState((bucket.budget / 100).toFixed(2))
  const nameInput = useRef(null)

  // Follow outside changes such as undo.
  useEffect(() => setName(bucket.name), [bucket.name])
  useEffect(() => setBudget((bucket.budget / 100).toFixed(2)), [bucket.budget])
  useEffect(() => {
    if (autoFocus) nameInput.current?.select()
  }, [autoFocus])

  const plural = count === 1 ? 'transaction' : 'transactions'

  function commitName() {
    const next = name.trim()
    if (!next || next === bucket.name) return setName(bucket.name)
    if (count && !confirm(`Rename "${bucket.name}" to "${next}"? It holds ${count} ${plural}.`)) return setName(bucket.name)
    onUpdate({ name: next })
  }

  function commitBudget() {
    const cents = parseAmount(budget)
    if (cents == null || cents < 0 || cents === bucket.budget) return setBudget((bucket.budget / 100).toFixed(2))
    onUpdate({ budget: cents })
  }

  function remove() {
    if (count && !confirm(`Delete "${bucket.name}"? Its ${count} ${plural} go back to unaccounted.`)) return
    onDelete()
  }

  const blurOnEnter = e => {
    if (e.key === 'Enter') e.currentTarget.blur()
  }

  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
      <label className="grid min-w-40 flex-1 gap-1 text-xs font-medium text-slate-500">
        Name
        <input ref={nameInput} className={inputClass} value={name} onChange={e => setName(e.target.value)} onBlur={commitName} onKeyDown={blurOnEnter} />
      </label>
      <label className="grid w-32 gap-1 text-xs font-medium text-slate-500">
        Monthly budget
        <span className="relative">
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-slate-400">$</span>
          <input
            className={cx(inputClass, 'w-full pl-5 tabular-nums')}
            inputMode="decimal"
            value={budget}
            onChange={e => setBudget(e.target.value)}
            onBlur={commitBudget}
            onKeyDown={blurOnEnter}
          />
        </span>
      </label>
      <button type="button" className={cx(buttonClass, 'text-rose-600 dark:text-rose-400')} onClick={remove}>
        <TrashIcon /> Delete
      </button>
    </div>
  )
}
