import { useEffect, useRef, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { useAnimatedNumber, useChangeCount } from '../hooks/useAnimatedNumber.js'
import { formatCents, parseAmount } from '../lib/money.js'
import { EXCLUDED } from '../lib/totals.js'
import BudgetBar from './BudgetBar.jsx'
import { buttonClass, cx, FileButton, inputClass, Kbd, primaryButtonClass } from './ui.jsx'

export default function BucketGrid({ buckets, totals, places, expandedId, newBucketId, onToggle, renderRows, onAddBucket, onUpdateBucket, onDeleteBucket, onImportBudget }) {
  return (
    <section className="flex flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Buckets</h2>
        <button type="button" className={buttonClass} onClick={onAddBucket}>
          + Add bucket
        </button>
      </div>

      {buckets.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-zinc-300 px-6 py-10 text-center text-sm text-zinc-500 dark:border-zinc-700">
          <p>Import a budget with a category and an amount per row, or add buckets by hand.</p>
          <FileButton label="Import budget" onFile={onImportBudget} className={primaryButtonClass} />
        </div>
      )}

      <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3 pb-4">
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
          name="Excluded"
          excluded
          spent={totals.excluded}
          count={totals.excludedCount}
          expanded={expandedId === EXCLUDED}
          onToggle={() => onToggle(EXCLUDED)}
        >
          <p className="mb-2 text-xs text-zinc-500">
            Card payments, transfers and income. These count toward no bucket and aren't unaccounted. Money-in rows start
            here; drag a real refund into the bucket it belongs to.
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

  let status
  if (excluded) status = `${count} item${count === 1 ? '' : 's'} set aside`
  else if (over) status = `+${formatCents(spent - budget)} over`
  else status = `${formatCents(budget - spent)} left`

  return (
    <div
      ref={setNodeRef}
      className={cx(
        'relative rounded-xl border p-3 transition-colors',
        expanded && 'col-span-full',
        excluded && 'border-dashed',
        isOver
          ? 'border-sky-500 bg-sky-50 ring-2 ring-sky-500/40 dark:bg-sky-950/40'
          : cx(
              excluded ? 'bg-zinc-100 dark:bg-zinc-900/60' : 'bg-white dark:bg-zinc-900',
              over ? 'border-red-300 dark:border-red-900' : 'border-zinc-200 dark:border-zinc-800',
            ),
      )}
    >
      {flashKey > 0 && <span key={flashKey} className={cx('flash pointer-events-none absolute inset-0 rounded-xl', over && 'flash-bad')} />}
      <button type="button" onClick={onToggle} aria-expanded={expanded} className="flex w-full flex-col gap-2 text-left">
        <span className="flex items-center gap-2">
          {shortcut && <Kbd>{shortcut}</Kbd>}
          <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
          <span className="text-xs text-zinc-500 tabular-nums">{count}</span>
          <span className={cx('text-xs text-zinc-400 transition-transform', expanded && 'rotate-180')} aria-hidden>
            ▾
          </span>
        </span>
        <span className="flex items-baseline justify-between gap-2 tabular-nums">
          <span className={cx('text-xl font-semibold', over && 'text-red-600 dark:text-red-400')}>{formatCents(shown)}</span>
          {!excluded && <span className="text-sm text-zinc-500">of {formatCents(budget)}</span>}
        </span>
        {!excluded && <BudgetBar spent={spent} budget={budget} />}
        <span className={cx('text-xs', over ? 'font-medium text-red-600 dark:text-red-400' : 'text-zinc-500')}>{status}</span>
      </button>
      {expanded && <div className="mt-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">{children}</div>}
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
      <label className="grid min-w-40 flex-1 gap-1 text-xs text-zinc-500">
        Name
        <input ref={nameInput} className={inputClass} value={name} onChange={e => setName(e.target.value)} onBlur={commitName} onKeyDown={blurOnEnter} />
      </label>
      <label className="grid w-32 gap-1 text-xs text-zinc-500">
        Budget
        <input
          className={cx(inputClass, 'tabular-nums')}
          inputMode="decimal"
          value={budget}
          onChange={e => setBudget(e.target.value)}
          onBlur={commitBudget}
          onKeyDown={blurOnEnter}
        />
      </label>
      <button type="button" className={cx(buttonClass, 'text-red-600 dark:text-red-400')} onClick={remove}>
        Delete bucket
      </button>
    </div>
  )
}
