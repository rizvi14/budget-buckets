import { useEffect, useMemo, useState } from 'react'
import { formatShortDate } from '../lib/dates.js'
import {
  applyBudgetMapping,
  applyTransactionMapping,
  guessBudgetMapping,
  guessTransactionMapping,
  toTable,
} from '../lib/mapping.js'
import { formatCents } from '../lib/money.js'
import { buttonClass, cx, inputClass, primaryButtonClass } from './ui.jsx'

const PREVIEW_ROWS = 8

const guess = (kind, table) => (kind === 'budget' ? guessBudgetMapping(table) : guessTransactionMapping(table))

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
  const items = kind === 'budget' ? result.buckets : result.transactions
  const set = patch => setMapping(m => ({ ...m, ...patch }))

  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  function changeSheet(i) {
    setSheetIndex(i)
    setMapping(guess(kind, toTable(sheets[i].rows)))
  }

  const columnProps = { headers: table.headers, sample: table.rows[0] ?? [] }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-zinc-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="mapping-title">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <h2 id="mapping-title" className="text-base font-semibold">
            {kind === 'budget' ? 'Map your budget columns' : 'Map your transaction columns'}
          </h2>
          <p className="truncate text-xs text-zinc-500">{fileName}</p>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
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

          <Preview kind={kind} items={items} skipped={result.skipped} />
        </div>

        <div className="flex justify-end gap-2 border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <button type="button" className={buttonClass} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className={primaryButtonClass} disabled={!items.length} onClick={() => onConfirm({ ...result, mapping })}>
            Import {items.length} {kind === 'budget' ? 'bucket' : 'transaction'}
            {items.length === 1 ? '' : 's'}
          </button>
        </div>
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
        <ColumnSelect label="Bank category (shown as a hint)" optional value={mapping.hintCol} onChange={v => set({ hintCol: v })} {...columnProps} />
      </div>

      <fieldset className="space-y-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
        <legend className="px-1 text-sm font-medium">Amounts</legend>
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

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-0.5" checked={mapping.excludeCredits} onChange={e => set({ excludeCredits: e.target.checked })} />
        <span>
          Start money-in rows (payments, refunds, income) in <strong>Excluded</strong>
        </span>
      </label>
    </div>
  )
}

function ColumnSelect({ label, value, onChange, headers, sample, optional = false }) {
  return (
    <label className="grid gap-1 text-sm">
      <span>
        {label}
        {!optional && <span className="text-red-500"> *</span>}
      </span>
      <select className={inputClass} value={value ?? ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))}>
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
      <input type="radio" checked={checked} onChange={onChange} />
      {children}
    </label>
  )
}

function Preview({ kind, items, skipped }) {
  const cell = 'px-2 py-1.5'
  let summary
  if (kind === 'budget') {
    summary = `${items.length} buckets · ${formatCents(items.reduce((s, b) => s + b.budget, 0))} total budget`
  } else {
    const out = items.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0)
    const moneyIn = items.filter(t => t.amount < 0).reduce((s, t) => s - t.amount, 0)
    summary = `${items.length} transactions · ${formatCents(out)} spent · ${formatCents(moneyIn)} money in`
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <h3 className="font-medium">Preview</h3>
        <span className="text-zinc-500">
          {summary}
          {skipped > 0 && <span className="text-amber-600 dark:text-amber-400"> · {skipped} row{skipped === 1 ? '' : 's'} skipped</span>}
        </span>
      </div>
      <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50 text-xs text-zinc-500 dark:bg-zinc-800/60">
            {kind === 'budget' ? (
              <tr>
                <th className={cell}>Category</th>
                <th className={cx(cell, 'text-right')}>Budget</th>
              </tr>
            ) : (
              <tr>
                <th className={cell}>Date</th>
                <th className={cell}>Description</th>
                <th className={cell}>Bank category</th>
                <th className={cx(cell, 'text-right')}>Amount (spending +)</th>
              </tr>
            )}
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {items.slice(0, PREVIEW_ROWS).map(item =>
              kind === 'budget' ? (
                <tr key={item.id}>
                  <td className={cell}>{item.name}</td>
                  <td className={cx(cell, 'text-right tabular-nums')}>{formatCents(item.budget)}</td>
                </tr>
              ) : (
                <tr key={item.id}>
                  <td className={cx(cell, 'whitespace-nowrap text-zinc-500')}>{formatShortDate(item.date) || item.rawDate}</td>
                  <td className={cell}>{item.description}</td>
                  <td className={cx(cell, 'text-zinc-500')}>{item.hint}</td>
                  <td className={cx(cell, 'text-right tabular-nums', item.amount < 0 && 'text-emerald-600 dark:text-emerald-400')}>
                    {formatCents(item.amount)}
                  </td>
                </tr>
              ),
            )}
            {!items.length && (
              <tr>
                <td className={cx(cell, 'py-6 text-center text-zinc-500')} colSpan={4}>
                  No rows could be read with these columns.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
