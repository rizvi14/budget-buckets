import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import BucketGrid from './components/BucketGrid.jsx'
import Header from './components/Header.jsx'
import MappingDialog from './components/MappingDialog.jsx'
import SummaryBar from './components/SummaryBar.jsx'
import TransactionList from './components/TransactionList.jsx'
import TransactionRow, { DragChip } from './components/TransactionRow.jsx'
import { budgetCsv, downloadText, transactionsCsv } from './lib/exportCsv.js'
import { makeId } from './lib/id.js'
import { defaultAssignments } from './lib/mapping.js'
import { readTabularFile } from './lib/readFile.js'
import { loadSampleSession } from './lib/sample.js'
import { emptySelection, nextSelection } from './lib/selection.js'
import { loadSession, saveSession } from './lib/storage.js'
import { computeTotals, EXCLUDED, groupByPlace, UNASSIGNED } from './lib/totals.js'
import { filterAndSort } from './lib/transactions.js'
import { emptySession, initHistory, sessionReducer } from './state/session.js'

export default function App() {
  const [history, dispatch] = useReducer(sessionReducer, null, () => initHistory(loadSession() ?? emptySession))
  const session = history.present
  const { buckets, transactions, assignments } = session

  useEffect(() => saveSession(session), [session])

  const totals = useMemo(() => computeTotals(session), [session])
  // Every place's transactions in date order, for the expanded bucket lists.
  const places = useMemo(() => {
    const groups = groupByPlace(session)
    return Object.fromEntries(Object.entries(groups).map(([place, list]) => [place, filterAndSort(list, '', 'date-asc')]))
  }, [session])
  const txById = useMemo(() => new Map(transactions.map(t => [t.id, t])), [transactions])

  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('date-asc')
  const visible = useMemo(() => filterAndSort(places[UNASSIGNED], query, sort), [places, query, sort])
  const visibleIds = useMemo(() => visible.map(t => t.id), [visible])

  const [selection, setSelection] = useState(emptySelection)
  const [focusId, setFocusId] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [newBucketId, setNewBucketId] = useState(null)
  const [importing, setImporting] = useState(null)
  const [error, setError] = useState(null)
  const [dragIds, setDragIds] = useState(null)
  const searchRef = useRef(null)

  // Arrow keys walk whichever list holds the focused row: the expanded bucket, or the unaccounted list.
  const expandedIds = expandedId ? (places[expandedId] ?? []).map(t => t.id) : []
  const navIds = focusId && expandedIds.includes(focusId) ? expandedIds : visibleIds

  function clearUi() {
    setSelection(emptySelection)
    setFocusId(null)
    setExpandedId(null)
    setQuery('')
  }

  const assign = (ids, target) => {
    if (ids.length) dispatch({ type: 'assign', ids, target: target === UNASSIGNED ? null : target })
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
    if (importing) return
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
    if (!list?.length) return <p className="px-2 py-6 text-center text-sm text-zinc-500">Drop transactions here</p>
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

  // ---- Import, export, session ----

  const hasData = buckets.length > 0 || transactions.length > 0

  async function startImport(kind, file) {
    setError(null)
    try {
      const sheets = await readTabularFile(file)
      if (!sheets.some(s => s.rows.length > 1)) throw new Error(`"${file.name}" has no data rows under a header row.`)
      setImporting({ kind, fileName: file.name, sheets })
    } catch (err) {
      setError(err.message)
    }
  }

  function confirmImport(result) {
    const { kind, fileName } = importing
    if (kind === 'budget') {
      const hasBucketed = Object.values(assignments).some(where => where !== EXCLUDED)
      if (
        hasBucketed &&
        !confirm('Replace the budget? Transactions stay in buckets whose names match the new file; the rest go back to unaccounted.')
      )
        return
      dispatch({ type: 'loadBudget', buckets: result.buckets, fileName })
    } else {
      if (transactions.length && !confirm('Replace the transactions? This clears every assignment you have made.')) return
      dispatch({
        type: 'loadTransactions',
        transactions: result.transactions,
        assignments: defaultAssignments(result.transactions, result.mapping.excludeCredits),
        fileName,
      })
    }
    setImporting(null)
    clearUi()
  }

  async function loadSample() {
    if (hasData && !confirm('Replace the current session with the sample budget and transactions?')) return
    setError(null)
    try {
      dispatch({ type: 'reset', session: await loadSampleSession() })
      clearUi()
    } catch (err) {
      setError(err.message)
    }
  }

  function resetSession() {
    if (!confirm('Start over? This clears the budget, the transactions and every assignment.')) return
    dispatch({ type: 'reset' })
    clearUi()
  }

  function exportTransactions() {
    const base = (session.files.transactions ?? 'transactions').replace(/\.[^.]+$/, '')
    downloadText(`${base}-bucketed.csv`, transactionsCsv(session))
  }

  function exportBudget() {
    const base = (session.files.budget ?? 'budget').replace(/\.[^.]+$/, '')
    downloadText(`${base}-summary.csv`, budgetCsv(session))
  }

  function addBucket() {
    const id = makeId()
    dispatch({ type: 'addBucket', bucket: { id, name: 'New bucket', budget: 0 } })
    setExpandedId(id)
    setNewBucketId(id)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragIds(null)}
    >
      <div className="flex min-h-screen flex-col lg:h-screen">
        <Header
          session={session}
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          onUndo={() => dispatch({ type: 'undo' })}
          onRedo={() => dispatch({ type: 'redo' })}
          onImport={startImport}
          onSample={loadSample}
          onExportTransactions={exportTransactions}
          onExportBudget={exportBudget}
          onReset={resetSession}
        />
        {error && (
          <div className="flex items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            <span>{error}</span>
            <button type="button" className="font-medium underline-offset-2 hover:underline" onClick={() => setError(null)}>
              Dismiss
            </button>
          </div>
        )}
        <SummaryBar totals={totals} hasTransactions={transactions.length > 0} />
        <main className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-4 p-4 lg:min-h-0 lg:grid-cols-[minmax(22rem,28rem)_1fr]">
          <TransactionList
            items={visible}
            totals={totals}
            hasTransactions={transactions.length > 0}
            query={query}
            onQuery={setQuery}
            sort={sort}
            onSort={setSort}
            searchRef={searchRef}
            renderRows={renderRows}
            onImport={file => startImport('transactions', file)}
            onSample={loadSample}
          />
          <BucketGrid
            buckets={buckets}
            totals={totals}
            places={places}
            expandedId={expandedId}
            newBucketId={newBucketId}
            onToggle={id => setExpandedId(current => (current === id ? null : id))}
            renderRows={renderRows}
            onAddBucket={addBucket}
            onUpdateBucket={(id, patch) => dispatch({ type: 'updateBucket', id, patch })}
            onDeleteBucket={id => dispatch({ type: 'deleteBucket', id })}
            onImportBudget={file => startImport('budget', file)}
          />
        </main>
      </div>
      <DragOverlay dropAnimation={null}>
        {dragIds && <DragChip transactions={dragIds.map(id => txById.get(id)).filter(Boolean)} />}
      </DragOverlay>
      {importing && (
        <MappingDialog
          kind={importing.kind}
          fileName={importing.fileName}
          sheets={importing.sheets}
          onCancel={() => setImporting(null)}
          onConfirm={confirmImport}
        />
      )}
    </DndContext>
  )
}
