import { useEffect, useMemo, useRef, useState } from 'react'
import { DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { makeId } from '../lib/id.js'
import { formatCents } from '../lib/money.js'
import { emptySelection, nextSelection } from '../lib/selection.js'
import { EXCLUDED, UNASSIGNED } from '../lib/totals.js'
import { filterAndSort } from '../lib/transactions.js'
import BucketGrid, { NOT_SPENDING } from './BucketGrid.jsx'
import { CheckCircleIcon } from './icons.jsx'
import SummaryBar from './SummaryBar.jsx'
import TransactionList from './TransactionList.jsx'
import TransactionRow, { DragChip } from './TransactionRow.jsx'
import { buttonClass, primaryButtonClass } from './ui.jsx'

const TIP_KEY = 'budget-buckets:tip-dismissed'

function readTipDismissed() {
  try {
    return localStorage.getItem(TIP_KEY) === '1'
  } catch {
    return false
  }
}

// The sorting screen for one month. Remounted per month, so selection and UI state reset on switch.
export default function Workspace({ session, dispatch, totals, places, keyboardActive, notify, onShowShortcuts, onStartNextMonth, onShowHistory }) {
  const { buckets, transactions, assignments } = session
  const txById = useMemo(() => new Map(transactions.map(t => [t.id, t])), [transactions])

  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('date-asc')
  const visible = useMemo(() => filterAndSort(places[UNASSIGNED], query, sort), [places, query, sort])
  const visibleIds = useMemo(() => visible.map(t => t.id), [visible])

  const [selection, setSelection] = useState(emptySelection)
  const [focusId, setFocusId] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [newBucketId, setNewBucketId] = useState(null)
  const [dragIds, setDragIds] = useState(null)
  const [tipDismissed, setTipDismissed] = useState(readTipDismissed)
  const searchRef = useRef(null)

  function dismissTip() {
    setTipDismissed(true)
    try {
      localStorage.setItem(TIP_KEY, '1')
    } catch {
      // only affects whether the tip shows again
    }
  }

  // Arrow keys walk whichever list holds the focused row: the expanded bucket, or the unaccounted list.
  const expandedIds = expandedId ? (places[expandedId] ?? []).map(t => t.id) : []
  const navIds = focusId && expandedIds.includes(focusId) ? expandedIds : visibleIds

  const placeName = target => (target === EXCLUDED ? NOT_SPENDING : target == null ? 'Unaccounted' : buckets.find(b => b.id === target)?.name ?? 'a bucket')

  function assign(ids, rawTarget) {
    const target = rawTarget === UNASSIGNED ? null : rawTarget
    const moving = ids.filter(id => (assignments[id] ?? null) !== target)
    if (!moving.length) return
    dispatch({ type: 'assign', ids: moving, target })
    if (!tipDismissed) dismissTip()

    const total = moving.reduce((sum, id) => sum + (txById.get(id)?.amount ?? 0), 0)
    const what = moving.length === 1 ? (txById.get(moving[0])?.description ?? '1 transaction') : `${moving.length} transactions`
    notify({
      message: (
        <>
          Moved <strong className="font-semibold">{what}</strong> ({formatCents(total)}) to <strong className="font-semibold">{placeName(target)}</strong>
        </>
      ),
      action: { label: 'Undo', run: () => dispatch({ type: 'undo' }) },
    })
  }

  // ---- Selection ----

  function clickRow(id, event, orderedIds) {
    setSelection(s => nextSelection(s, id, orderedIds, { shift: event.shiftKey, toggle: event.ctrlKey || event.metaKey }))
    setFocusId(id)
  }

  function moveFocus(step, extend) {
    if (!navIds.length) return
    const i = navIds.indexOf(focusId)
    const next = i === -1 ? navIds[step > 0 ? 0 : navIds.length - 1] : navIds[Math.min(navIds.length - 1, Math.max(0, i + step))]
    setFocusId(next)
    setSelection(s =>
      extend
        ? nextSelection(s.anchor != null ? s : { ...s, anchor: focusId ?? next }, next, navIds, { shift: true })
        : { ids: new Set([next]), anchor: next },
    )
  }

  // Moves the selection (or the focused row) and puts the cursor on the next row,
  // so pressing number keys in a row works through the list.
  function keyboardAssign(target) {
    const ids = selection.ids.size ? [...selection.ids] : focusId ? [focusId] : []
    if (!ids.length) return
    const listPlace = navIds === visibleIds ? null : expandedId
    if ((target ?? null) === listPlace) return
    const moving = new Set(ids)
    const first = navIds.findIndex(id => moving.has(id))
    const remaining = navIds.filter(id => !moving.has(id))
    const next = first === -1 ? null : remaining[Math.min(first, remaining.length - 1)] ?? null
    assign(ids, target)
    setSelection(next ? { ids: new Set([next]), anchor: next } : emptySelection)
    setFocusId(next)
  }

  // ---- Keyboard ----

  const onKeyDown = useRef(null)
  onKeyDown.current = e => {
    if (!keyboardActive) return
    const el = e.target
    const typing = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
    const mod = e.ctrlKey || e.metaKey
    const key = e.key.toLowerCase()

    if (mod && (key === 'z' || key === 'y')) {
      if (typing) return
      e.preventDefault()
      dispatch({ type: key === 'y' || e.shiftKey ? 'redo' : 'undo' })
      return
    }
    if (typing) {
      if (e.key === 'Escape') el.blur()
      return
    }
    if (el.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return
    if (mod && key === 'a') {
      e.preventDefault()
      setSelection({ ids: new Set(visibleIds), anchor: visibleIds[0] ?? null })
      return
    }
    if (mod || e.altKey) return

    if (e.key === 'Escape') setSelection(emptySelection)
    else if (e.key === '?') onShowShortcuts()
    else if (e.key === '/') {
      e.preventDefault()
      searchRef.current?.focus()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      moveFocus(e.key === 'ArrowDown' ? 1 : -1, e.shiftKey)
    } else if (e.key === ' ') {
      if (!focusId) return
      e.preventDefault()
      setSelection(s => nextSelection(s, focusId, navIds, { toggle: true }))
    } else if (/^[1-9]$/.test(e.key)) {
      const bucket = buckets[Number(e.key) - 1]
      if (bucket) keyboardAssign(bucket.id)
    } else if (e.key === '0' || key === 'x') {
      keyboardAssign(EXCLUDED)
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      keyboardAssign(null)
    }
  }
  useEffect(() => {
    const handler = e => onKeyDown.current(e)
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  // ---- Drag and drop ----

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  )

  function handleDragStart({ active }) {
    if (selection.ids.has(active.id)) {
      setDragIds([...selection.ids])
    } else {
      setSelection({ ids: new Set([active.id]), anchor: active.id })
      setFocusId(active.id)
      setDragIds([active.id])
    }
  }

  function handleDragEnd({ over }) {
    if (over && dragIds) {
      assign(dragIds, over.id)
      setSelection(emptySelection)
    }
    setDragIds(null)
  }

  const dragSet = useMemo(() => new Set(dragIds ?? []), [dragIds])

  const renderRows = list => {
    if (!list?.length) {
      return <p className="rounded-lg border border-dashed border-slate-300 px-2 py-5 text-center text-sm text-slate-500 dark:border-slate-700">Drop transactions here</p>
    }
    const orderedIds = list.map(t => t.id)
    return (
      <ul className="space-y-0.5 select-none">
        {list.map(tx => (
          <TransactionRow
            key={tx.id}
            tx={tx}
            selected={selection.ids.has(tx.id)}
            focused={focusId === tx.id}
            dimmed={dragSet.has(tx.id)}
            onClick={e => clickRow(tx.id, e, orderedIds)}
          />
        ))}
      </ul>
    )
  }

  function addBucket() {
    const id = makeId()
    dispatch({ type: 'addBucket', bucket: { id, name: 'New bucket', budget: 0 } })
    setExpandedId(id)
    setNewBucketId(id)
  }

  const allSorted = transactions.length > 0 && totals.unassignedCount === 0

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragIds(null)}
    >
      <div className="flex flex-1 flex-col gap-4 p-4 lg:min-h-0">
        <SummaryBar totals={totals} transactionCount={transactions.length} bucketCount={buckets.length} />

        {allSorted && (
          <div className="pop-in flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-900 dark:bg-emerald-950/40">
            <CheckCircleIcon className="hidden size-6 shrink-0 text-emerald-600 sm:block dark:text-emerald-400" />
            <div className="min-w-0 flex-1 basis-64">
              <p className="font-semibold text-emerald-900 dark:text-emerald-100">All {transactions.length} transactions are accounted for</p>
              <p className="text-sm text-emerald-800/80 dark:text-emerald-300/80">
                {totals.overCount
                  ? `${totals.overCount} bucket${totals.overCount === 1 ? ' went' : 's went'} over, by ${formatCents(totals.overAmount)} in total.`
                  : 'And every bucket stayed within budget.'}{' '}
                This month is saved; you can come back to it any time.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={buttonClass} onClick={onShowHistory}>
                See history
              </button>
              <button type="button" className={primaryButtonClass} onClick={onStartNextMonth}>
                Start next month
              </button>
            </div>
          </div>
        )}

        <div className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-4 lg:min-h-0 lg:grid-cols-[minmax(22rem,27rem)_minmax(0,1fr)]">
          <TransactionList
            items={visible}
            totals={totals}
            query={query}
            onQuery={setQuery}
            sort={sort}
            onSort={setSort}
            searchRef={searchRef}
            renderRows={renderRows}
            onShowShortcuts={onShowShortcuts}
          />
          <BucketGrid
            buckets={buckets}
            totals={totals}
            places={places}
            expandedId={expandedId}
            newBucketId={newBucketId}
            showTip={!tipDismissed && buckets.length > 0}
            onDismissTip={dismissTip}
            onToggle={id => setExpandedId(current => (current === id ? null : id))}
            renderRows={renderRows}
            onAddBucket={addBucket}
            onUpdateBucket={(id, patch) => dispatch({ type: 'updateBucket', id, patch })}
            onDeleteBucket={id => dispatch({ type: 'deleteBucket', id })}
          />
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {dragIds && <DragChip transactions={dragIds.map(id => txById.get(id)).filter(Boolean)} />}
      </DragOverlay>
    </DndContext>
  )
}
