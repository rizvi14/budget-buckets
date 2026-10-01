import { buttonClass, cx, FileButton } from './ui.jsx'

const Divider = () => <span className="mx-1 hidden h-6 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />

export default function Header({ session, canUndo, canRedo, onUndo, onRedo, onImport, onSample, onExportTransactions, onExportBudget, onReset }) {
  const { files, buckets, transactions } = session
  const hasData = buckets.length > 0 || transactions.length > 0

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mr-auto min-w-0">
        <h1 className="text-lg font-semibold tracking-tight">Budget Buckets</h1>
        <p className="truncate text-xs text-zinc-500">
          {files.budget ?? 'No budget loaded'} · {files.transactions ?? 'No transactions loaded'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FileButton label="Import budget" onFile={file => onImport('budget', file)} />
        <FileButton label="Import transactions" onFile={file => onImport('transactions', file)} />
        <button type="button" className={buttonClass} onClick={onSample}>
          Load sample
        </button>
        <Divider />
        <button type="button" className={buttonClass} onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)">
          Undo
        </button>
        <button type="button" className={buttonClass} onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">
          Redo
        </button>
        <Divider />
        <button type="button" className={buttonClass} onClick={onExportTransactions} disabled={!transactions.length}>
          Export transactions
        </button>
        <button type="button" className={buttonClass} onClick={onExportBudget} disabled={!buckets.length}>
          Export budget
        </button>
        <button
          type="button"
          className={cx(buttonClass, 'text-red-600 dark:text-red-400')}
          onClick={onReset}
          disabled={!hasData}
        >
          New session
        </button>
      </div>
    </header>
  )
}
