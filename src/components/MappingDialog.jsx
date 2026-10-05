import { useMemo, useState } from 'react'
import { formatShortDate } from '../lib/dates.js'
import {
  applyBudgetMapping,
  applyTransactionMapping,
  guessBudgetMapping,
  guessTransactionMapping,
  toTable,
} from '../lib/mapping.js'
import { formatCents } from '../lib/money.js'
import { AlertIcon, CheckCircleIcon, ChevronDownIcon } from './icons.jsx'
import { buttonClass, cx, inputClass, Modal, primaryButtonClass } from './ui.jsx'

const PREVIEW_ROWS = 6

const guess = (kind, table) => (kind === 'budget' ? guessBudgetMapping(table) : guessTransactionMapping(table))

// When the guessed columns read nearly every row cleanly, the dialog leads with a one-line
// summary and tucks the column pickers away; otherwise it opens straight onto them.
function isConfident(kind, mapping, result, rowCount) {
  const items = kind === 'budget' ? result.buckets : result.transactions
  if (!items.length || result.skipped > Math.max(1, rowCount * 0.1)) return false
  if (kind === 'budget') return mapping.categoryCol != null && mapping.amountCol != null
  if (mapping.descriptionCol == null) return false
  if (mapping.dateCol != null && result.transactions.filter(t => t.date).length < items.length * 0.9) return false
  return true
}

export default function MappingDialog({ kind, fileName, sheets, onCancel, onConfirm }) {
  // Workbooks often lead with a cover or notes sheet, so open on the one with the most rows.
  const [sheetIndex, setSheetIndex] = useState(() =>
    sheets.reduce((best, s, i) => (s.rows.length > sheets[best].rows.length ? i : best), 0),
  )
  const table = useMemo(() => toTable(sheets[sheetIndex].rows), [sheets, sheetIndex])
  const [mapping, setMapping] = useState(() => guess(kind, table))
  const result = useMemo(
    () => (kind === 'budget' ? applyBudgetMapping(table, mapping) : applyTransactionMapping(table, mapping)),
    [kind, table, mapping],
  )
  const [confidentAtOpen] = useState(() => isConfident(kind, mapping, result, table.rows.length))
  const [showColumns, setShowColumns] = useState(!confidentAtOpen)

  const items = kind === 'budget' ? result.buckets : result.transactions
  const set = patch => setMapping(m => ({ ...m, ...patch }))
  const noun = kind === 'budget' ? 'bucket' : 'transaction'

  function changeSheet(i) {
    setSheetIndex(i)
    setMapping(guess(kind, toTable(sheets[i].rows)))
  }

  const columnProps = { headers: table.headers, sample: table.rows[0] ?? [] }

  return (
    <Modal
      title={kind === 'budget' ? 'Import budget' : 'Import transactions'}
      onClose={onCancel}
      size="max-w-3xl"
      footer={
        <>
          <button type="button" className={buttonClass} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className={primaryButtonClass} disabled={!items.length} onClick={() => onConfirm({ ...result, mapping })}>
            Import {items.length} {noun}
            {items.length === 1 ? '' : 's'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <Summary kind={kind} fileName={fileName} items={items} skipped={result.skipped} confident={confidentAtOpen && items.length > 0} />

        {kind === 'transactions' && (
          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800/50">
            <input type="checkbox" className="mt-0.5 accent-indigo-600" checked={mapping.excludeCredits} onChange={e => set({ excludeCredits: e.target.checked })} />
            <span>
              Put money coming in (card payments, refunds, income) in <strong>Not spending</strong> to start.
              <span className="block text-xs text-slate-500 dark:text-slate-400">You can drag a refund onto its bucket later.</span>
            </span>
          </label>
        )}

        <Preview kind={kind} items={items} />

        <div className="rounded-lg border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setShowColumns(s => !s)}
            aria-expanded={showColumns}
            className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-medium"
          >
            <span>{confidentAtOpen ? 'Adjust columns' : 'Choose columns'}</span>
            <ChevronDownIcon className={cx('size-4 text-slate-400 transition-transform', showColumns && 'rotate-180')} />
          </button>
          {showColumns && (
            <div className="space-y-4 border-t border-slate-200 p-3 dark:border-slate-700">
              {sheets.length > 1 && (
                <label className="grid max-w-xs gap-1 text-sm">
                  Sheet
                  <select className={inputClass} value={sheetIndex} onChange={e => changeSheet(Number(e.target.value))}>
                    {sheets.map((s, i) => (
                      <option key={s.name} value={i}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {kind === 'budget' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <ColumnSelect label="Category" value={mapping.categoryCol} onChange={v => set({ categoryCol: v })} {...columnProps} />
                  <ColumnSelect label="Budget amount" value={mapping.amountCol} onChange={v => set({ amountCol: v })} {...columnProps} />
                </div>
              ) : (
                <TransactionFields mapping={mapping} set={set} columnProps={columnProps} />
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}

function Summary({ kind, fileName, items, skipped, confident }) {
  let detail
  if (kind === 'budget') {
    detail = `${items.length} buckets · ${formatCents(items.reduce((s, b) => s + b.budget, 0))} a month`
  } else {
    const spent = items.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0)
    const moneyIn = items.filter(t => t.amount < 0).reduce((s, t) => s - t.amount, 0)
    const dates = items.map(t => t.date).filter(Boolean).sort()
    const range = dates.length ? `${formatShortDate(dates[0])} – ${formatShortDate(dates.at(-1))} · ` : ''
    detail = `${range}${items.length} transactions · ${formatCents(spent)} spent · ${formatCents(moneyIn)} came in`
  }

  return (
    <div
      className={cx(
        'flex items-start gap-3 rounded-lg px-3.5 py-3',
        confident
          ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100'
          : 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100',
      )}
    >
      {confident ? <CheckCircleIcon className="mt-0.5 size-5 shrink-0 text-emerald-600" /> : <AlertIcon className="mt-0.5 size-5 shrink-0 text-amber-600" />}
      <div className="min-w-0 text-sm">
        <p className="font-semibold">{confident ? `Looks good: ${fileName}` : `Check the columns for ${fileName}`}</p>
        <p className="mt-0.5 opacity-90">
          {items.length ? detail : 'No rows could be read with the current columns. Pick them below.'}
          {skipped > 0 && ` · ${skipped} row${skipped === 1 ? '' : 's'} skipped`}
        </p>
      </div>
    </div>
  )
}

function TransactionFields({ mapping, set, columnProps }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <ColumnSelect label="Description" value={mapping.descriptionCol} onChange={v => set({ descriptionCol: v })} {...columnProps} />
        <ColumnSelect label="Date" optional value={mapping.dateCol} onChange={v => set({ dateCol: v })} {...columnProps} />
        <ColumnSelect label="Bank category (a hint)" optional value={mapping.hintCol} onChange={v => set({ hintCol: v })} {...columnProps} />
      </div>
      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-medium">Amounts</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <Radio checked={mapping.amountMode === 'single'} onChange={() => set({ amountMode: 'single' })}>
            One amount column
          </Radio>
          <Radio checked={mapping.amountMode === 'split'} onChange={() => set({ amountMode: 'split' })}>
            Separate debit and credit columns
          </Radio>
        </div>
        {mapping.amountMode === 'single' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <ColumnSelect label="Amount" value={mapping.amountCol} onChange={v => set({ amountCol: v })} {...columnProps} />
            <div className="grid content-start gap-1 text-sm">
              <span>Spending shows as</span>
              <Radio checked={mapping.spendingSign === 'negative'} onChange={() => set({ spendingSign: 'negative' })}>
                negative, e.g. −45.00
              </Radio>
              <Radio checked={mapping.spendingSign === 'positive'} onChange={() => set({ spendingSign: 'positive' })}>
                positive, e.g. 45.00
              </Radio>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <ColumnSelect label="Debit (money out)" optional value={mapping.debitCol} onChange={v => set({ debitCol: v })} {...columnProps} />
            <ColumnSelect label="Credit (money in)" optional value={mapping.creditCol} onChange={v => set({ creditCol: v })} {...columnProps} />
          </div>
        )}
      </fieldset>
    </div>
  )
}

function ColumnSelect({ label, value, onChange, headers, sample, optional = false }) {
  return (
    <label className="grid min-w-0 gap-1 text-sm">
      <span>
        {label}
        {!optional && <span className="text-rose-500"> *</span>}
      </span>
      <select className={cx(inputClass, 'w-full min-w-0')} value={value ?? ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))}>
        <option value="">{optional ? '— none —' : '— choose a column —'}</option>
        {headers.map((header, i) => (
          <option key={i} value={i}>
            {header}
            {sample[i] ? `  (e.g. ${sample[i].length > 24 ? `${sample[i].slice(0, 24)}…` : sample[i]})` : ''}
          </option>
        ))}
      </select>
    </label>
  )
}

function Radio({ checked, onChange, children }) {
  return (
    <label className="flex items-center gap-2">
      <input type="radio" className="accent-indigo-600" checked={checked} onChange={onChange} />
      {children}
    </label>
  )
}

function Preview({ kind, items }) {
  const cell = 'px-3 py-1.5'
  if (!items.length) return null
  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            {kind === 'budget' ? (
              <tr>
                <th className={cell}>Bucket</th>
                <th className={cx(cell, 'text-right')}>Monthly budget</th>
              </tr>
            ) : (
              <tr>
                <th className={cell}>Date</th>
                <th className={cell}>Description</th>
                <th className={cell}>Bank category</th>
                <th className={cx(cell, 'text-right')}>Amount</th>
              </tr>
            )}
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.slice(0, PREVIEW_ROWS).map(item =>
              kind === 'budget' ? (
                <tr key={item.id}>
                  <td className={cell}>{item.name}</td>
                  <td className={cx(cell, 'text-right tabular-nums')}>{formatCents(item.budget)}</td>
                </tr>
              ) : (
                <tr key={item.id}>
                  <td className={cx(cell, 'whitespace-nowrap text-slate-500')}>{formatShortDate(item.date) || item.rawDate}</td>
                  <td className={cx(cell, 'max-w-64 truncate')}>{item.description}</td>
                  <td className={cx(cell, 'max-w-40 truncate text-slate-500')}>{item.hint}</td>
                  <td className={cx(cell, 'text-right whitespace-nowrap tabular-nums', item.amount < 0 && 'text-emerald-600 dark:text-emerald-400')}>
                    {formatCents(item.amount)}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      {items.length > PREVIEW_ROWS && (
        <p className="mt-1.5 text-xs text-slate-500">
          and {items.length - PREVIEW_ROWS} more. {kind === 'transactions' && 'Spending shows as positive, money in as negative.'}
        </p>
      )}
    </div>
  )
}
