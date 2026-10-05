import { formatCents } from '../lib/money.js'
import { CheckIcon } from './icons.jsx'
import { buttonClass, cardClass, cx, DropZone, linkButtonClass, primaryButtonClass } from './ui.jsx'

// Shown until a month has transactions (and a budget, unless the user chose to build one by hand).
export default function SetupView({ monthName, session, budgetSkipped, reusable, onBudgetFile, onTransactionsFile, onReuseBudget, onSkipBudget, onSample }) {
  const { buckets, transactions } = session
  const budgetDone = buckets.length > 0 || budgetSkipped
  const transactionsDone = transactions.length > 0
  const totalBudget = buckets.reduce((sum, b) => sum + b.budget, 0)

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{monthName === 'New month' ? 'Set up a new month' : `Set up ${monthName}`}</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Two files and you’re sorting. Nothing leaves your computer.{' '}
          <button type="button" className={linkButtonClass} onClick={onSample}>
            Try it with sample data
          </button>
        </p>
      </div>

      <ol className="space-y-4">
        <Step number={1} title="Your budget" done={budgetDone} active={!budgetDone}>
          {budgetDone ? (
            <Done
              text={
                buckets.length
                  ? `${buckets.length} bucket${buckets.length === 1 ? '' : 's'} · ${formatCents(totalBudget)} a month`
                  : 'You’ll add buckets by hand'
              }
              action={<DropZoneLink label={buckets.length ? 'Replace' : 'Import a file instead'} onFile={onBudgetFile} />}
            />
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">A file with a category and an amount on each row, like “Groceries, 600”.</p>
              <DropZone title="Drop your budget file" onFile={onBudgetFile} />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                {reusable && (
                  <button type="button" className={buttonClass} onClick={onReuseBudget}>
                    Reuse the budget from {reusable.name}
                  </button>
                )}
                <button type="button" className={linkButtonClass} onClick={onSkipBudget}>
                  Skip, I’ll add buckets by hand
                </button>
              </div>
            </div>
          )}
        </Step>

        <Step number={2} title="This month’s transactions" done={transactionsDone} active={budgetDone && !transactionsDone}>
          {transactionsDone ? (
            <Done text={`${transactions.length} transactions`} action={<DropZoneLink label="Replace" onFile={onTransactionsFile} />} />
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                The export from your bank or card: download the statement as CSV or Excel. Any column layout works; you’ll confirm it next.
              </p>
              <DropZone title="Drop your transactions file" onFile={onTransactionsFile} />
            </div>
          )}
        </Step>

        <Step number={3} title="Sort them into buckets" active={false}>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Drag each transaction onto its bucket and watch every bucket fill up, and go red when it’s over.
          </p>
          {transactionsDone && !buckets.length && (
            <button type="button" className={cx(primaryButtonClass, 'mt-3')} onClick={onSkipBudget}>
              Start sorting without a budget file
            </button>
          )}
        </Step>
      </ol>
    </div>
  )
}

function Step({ number, title, done, active, children }) {
  return (
    <li
      className={cx(
        cardClass,
        'flex gap-4 p-5',
        active && 'ring-2 ring-indigo-500/30',
        !active && !done && 'opacity-80',
      )}
    >
      <span
        className={cx(
          'grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold',
          done
            ? 'bg-emerald-500 text-white'
            : active
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
        )}
      >
        {done ? <CheckIcon className="size-4" /> : number}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="mb-2 font-semibold">{title}</h2>
        {children}
      </div>
    </li>
  )
}

function Done({ text, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
      <span className="font-medium">{text}</span>
      {action}
    </div>
  )
}

function DropZoneLink({ label, onFile }) {
  return (
    <label className={cx(linkButtonClass, 'cursor-pointer')}>
      {label}
      <input
        type="file"
        accept=".csv,.xlsx,.xls,.xlsm,text/csv"
        hidden
        onChange={e => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onFile(file)
        }}
      />
    </label>
  )
}
