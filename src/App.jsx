import { useEffect, useMemo, useReducer, useState } from 'react'
import Header from './components/Header.jsx'
import HistoryView from './components/HistoryView.jsx'
import MappingDialog from './components/MappingDialog.jsx'
import SetupView from './components/SetupView.jsx'
import ShortcutsDialog from './components/ShortcutsDialog.jsx'
import { Toast, useFilePicker, useToast } from './components/ui.jsx'
import Workspace from './components/Workspace.jsx'
import { useLibrary } from './hooks/useLibrary.js'
import { downloadBackup, readBackupFile } from './lib/backup.js'
import { allTransactionsCsv, budgetCsv, downloadText, historyCsv, transactionsCsv } from './lib/exportCsv.js'
import { makeId } from './lib/id.js'
import {
  addMonth,
  buildHistory,
  createMonth,
  isEmptyMonth,
  mergeLibraries,
  monthFromBudget,
  monthName,
  orderedMonths,
  removeMonth,
  updateMonth,
} from './lib/library.js'
import { defaultAssignments } from './lib/mapping.js'
import { readTabularFile } from './lib/readFile.js'
import { loadSampleSession } from './lib/sample.js'
import { computeTotals, EXCLUDED, groupByPlace } from './lib/totals.js'
import { filterAndSort } from './lib/transactions.js'
import { emptySession, initHistory, sessionReducer } from './state/session.js'

export default function App() {
  const { library, setLibrary, backup, restored } = useLibrary()

  // A file dropped outside a drop zone would otherwise navigate the tab away from the app.
  useEffect(() => {
    const block = e => {
      if (e.dataTransfer?.types?.includes('Files')) e.preventDefault()
    }
    window.addEventListener('dragover', block)
    window.addEventListener('drop', block)
    return () => {
      window.removeEventListener('dragover', block)
      window.removeEventListener('drop', block)
    }
  }, [])

  if (!library) {
    return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Loading your months…</div>
  }
  return <Main library={library} setLibrary={setLibrary} backup={backup} restored={restored} />
}

function Main({ library, setLibrary, backup, restored }) {
  const current = library.months[library.currentId]
  const [history, dispatch] = useReducer(sessionReducer, current.session, initHistory)
  const session = history.present

  // Every edit to the open month is written back into the library (which autosaves and backs up).
  useEffect(() => {
    setLibrary(lib => (lib.months[lib.currentId]?.session === session ? lib : updateMonth(lib, lib.currentId, { session })))
  }, [session, setLibrary])

  const totals = useMemo(() => computeTotals(session), [session])
  // Every place's transactions in date order, for the expanded bucket lists.
  const places = useMemo(() => {
    const groups = groupByPlace(session)
    return Object.fromEntries(Object.entries(groups).map(([place, list]) => [place, filterAndSort(list, '', 'date-asc')]))
  }, [session])

  const [tab, setTab] = useState('sort')
  const [importing, setImporting] = useState(null)
  const [error, setError] = useState(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [skippedBudgetFor, setSkippedBudgetFor] = useState(null)
  const { toast, notify, close: closeToast } = useToast()

  useEffect(() => {
    if (restored) notify({ message: `Restored ${restored} month${restored === 1 ? '' : 's'} from the backups folder.` })
  }, [restored, notify])

  // ---- Months ----

  function openMonth(lib, id) {
    setLibrary({ ...lib, currentId: id })
    dispatch({ type: 'reset', session: lib.months[id].session })
    setImporting(null)
    closeToast()
  }

  function startMonth(month, message) {
    openMonth(addMonth(library, month), month.id)
    setTab('sort')
    if (message) notify({ message })
  }

  const monthActions = {
    onSwitch: id => id !== library.currentId && openMonth(library, id),
    onNewFromBudget: () =>
      startMonth(monthFromBudget(session), `New month started with ${session.buckets.length} buckets. Import its transactions next.`),
    onNewBlank: () => startMonth(createMonth()),
    onRename: name => setLibrary(lib => updateMonth(lib, lib.currentId, { name: name || null })),
    onDelete: () => {
      if (!confirm(`Delete ${monthName(current)}? Its budget, transactions and sorting are removed for good.`)) return
      const next = removeMonth(library, current.id)
      openMonth(next, next.currentId)
    },
  }

  // ---- Import ----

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
      const hasBucketed = Object.values(session.assignments).some(where => where !== EXCLUDED)
      if (hasBucketed && !confirm('Replace the budget? Transactions stay in buckets whose names match the new file; the rest go back to unaccounted.')) return
      dispatch({ type: 'loadBudget', buckets: result.buckets, fileName })
      notify({ message: `Imported ${result.buckets.length} buckets from ${fileName}.` })
    } else {
      if (session.transactions.length && !confirm(`Replace this month’s ${session.transactions.length} transactions? This clears your sorting for this month.`)) return
      dispatch({
        type: 'loadTransactions',
        transactions: result.transactions,
        assignments: defaultAssignments(result.transactions, result.mapping.excludeCredits),
        fileName,
      })
      notify({ message: `Imported ${result.transactions.length} transactions from ${fileName}.` })
    }
    setImporting(null)
    setTab('sort')
  }

  const [budgetPicker, pickBudget] = useFilePicker(file => startImport('budget', file))
  const [transactionsPicker, pickTransactions] = useFilePicker(file => startImport('transactions', file))
  const [backupPicker, pickBackup] = useFilePicker(restoreBackup, '.json,application/json')

  async function loadSample() {
    setError(null)
    try {
      const sample = await loadSampleSession()
      if (isEmptyMonth({ session })) {
        dispatch({ type: 'reset', session: sample })
        setLibrary(lib => updateMonth(lib, lib.currentId, { name: 'Sample data' }))
        setTab('sort')
      } else {
        startMonth(createMonth(sample, 'Sample data'), 'Opened the sample data as its own month. Your other months are untouched.')
      }
    } catch (err) {
      setError(err.message)
    }
  }

  function reuseBudget(month) {
    const buckets = month.session.buckets.map(b => ({ ...b, id: makeId() }))
    dispatch({ type: 'loadBudget', buckets, fileName: month.session.files.budget ?? `Budget from ${monthName(month)}` })
  }

  // ---- Backup ----

  async function restoreBackup(file) {
    setError(null)
    try {
      const incoming = await readBackupFile(file)
      const { library: merged, added, updated } = mergeLibraries(library, incoming)
      setLibrary(merged)
      const open = merged.months[merged.currentId].session
      if (open !== session) dispatch({ type: 'reset', session: open })
      notify({
        message: added || updated ? `Restored from ${file.name}: ${added} new month${added === 1 ? '' : 's'}, ${updated} updated.` : `Nothing new in ${file.name}; you already have all of it.`,
      })
    } catch (err) {
      setError(err.message)
    }
  }

  // ---- Export ----

  const baseName = (name, fallback) => (name ?? fallback).replace(/\.[^.]+$/, '')
  const slug = monthName(current).toLowerCase().replace(/[^a-z0-9]+/g, '-')

  const actions = {
    importBudget: pickBudget,
    importTransactions: pickTransactions,
    loadSample,
    exportTransactions: () => downloadText(`${baseName(session.files.transactions, slug)}-bucketed.csv`, transactionsCsv(session)),
    exportBudget: () => downloadText(`${slug}-budget-summary.csv`, budgetCsv(session)),
    exportHistory: () => downloadText('budget-buckets-history.csv', historyCsv(buildHistory(library))),
    exportAllTransactions: () => downloadText('budget-buckets-all-transactions.csv', allTransactionsCsv(library)),
    downloadBackup: () => downloadBackup(library),
    restoreBackup: pickBackup,
    showShortcuts: () => setShowShortcuts(true),
    clearMonth: () => {
      if (!confirm(`Clear ${monthName(current)}? Its budget, transactions and sorting are removed; the month itself stays.`)) return
      dispatch({ type: 'reset', session: emptySession })
      setSkippedBudgetFor(null)
    },
  }

  // ---- Render ----

  const inSetup = session.transactions.length === 0 || (session.buckets.length === 0 && skippedBudgetFor !== current.id)
  const reusable = orderedMonths(library).find(m => m.id !== current.id && m.session.buckets.length > 0)

  return (
    <div className="flex min-h-screen flex-col lg:h-screen">
      <Header
        library={library}
        session={session}
        tab={tab}
        onTab={setTab}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={() => dispatch({ type: 'undo' })}
        onRedo={() => dispatch({ type: 'redo' })}
        backup={backup}
        months={monthActions}
        actions={actions}
      />
      {budgetPicker}
      {transactionsPicker}
      {backupPicker}

      {error && (
        <div className="flex items-center justify-between gap-3 border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
          <span className="min-w-0">{error}</span>
          <button type="button" className="shrink-0 font-medium underline-offset-2 hover:underline" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      {tab === 'history' ? (
        <main className="flex-1 lg:min-h-0 lg:overflow-y-auto">
          <HistoryView
            library={library}
            onOpenMonth={id => {
              monthActions.onSwitch(id)
              setTab('sort')
            }}
            onExportHistory={actions.exportHistory}
            onExportAllTransactions={actions.exportAllTransactions}
          />
        </main>
      ) : inSetup ? (
        <main className="flex-1 lg:min-h-0 lg:overflow-y-auto">
          <SetupView
            monthName={monthName(current)}
            session={session}
            budgetSkipped={skippedBudgetFor === current.id}
            reusable={reusable && { name: monthName(reusable) }}
            onBudgetFile={file => startImport('budget', file)}
            onTransactionsFile={file => startImport('transactions', file)}
            onReuseBudget={() => reuseBudget(reusable)}
            onSkipBudget={() => setSkippedBudgetFor(current.id)}
            onSample={loadSample}
          />
        </main>
      ) : (
        <main className="flex flex-1 flex-col lg:min-h-0">
          <Workspace
            key={current.id}
            session={session}
            dispatch={dispatch}
            totals={totals}
            places={places}
            keyboardActive={!importing && !showShortcuts}
            notify={notify}
            onShowShortcuts={() => setShowShortcuts(true)}
            onStartNextMonth={monthActions.onNewFromBudget}
            onShowHistory={() => setTab('history')}
          />
        </main>
      )}

      {importing && (
        <MappingDialog
          kind={importing.kind}
          fileName={importing.fileName}
          sheets={importing.sheets}
          onCancel={() => setImporting(null)}
          onConfirm={confirmImport}
        />
      )}
      {showShortcuts && <ShortcutsDialog onClose={() => setShowShortcuts(false)} />}
      <Toast toast={toast} onClose={closeToast} />
    </div>
  )
}
