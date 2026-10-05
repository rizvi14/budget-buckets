# Budget Buckets

Load a budget and a bank/card export, then drag every transaction into the budget bucket it belongs to. Each bucket fills live as you go, turns red when it goes over, and a running **Unaccounted** total shows what's still left to sort. Every month you sort is saved, so you can reopen it, edit it, or compare months in **History**.

Everything runs on your machine. Files are parsed in the browser and never uploaded anywhere.

## Run it

On Windows, double-click **`start.bat`**. It installs dependencies on first run, starts the app and opens it in your browser. Close the window to stop it.

Or from a terminal:

```bash
npm install
npm run dev        # http://localhost:5180 (fixed: browser storage is per-port)
npm test           # unit tests (Vitest)
npm run build      # static site in dist/
```

New here? On the setup screen, click **Try it with sample data** (files in `public/samples/`).

## Months, saving and backups

The app keeps a library of months. Each month is one budget, one statement, and where every transaction ended up. Switch, rename, delete, or start a month from the month menu in the header. **New month from this budget** copies the buckets and amounts, ready for the next statement.

Two copies of everything are kept automatically:

1. **Autosave** to the browser (IndexedDB) on every change.
2. **Auto-backup** to the `backups/` folder in this project, a moment after every change: `latest.json` plus one snapshot per day (the last 30 are kept). The local server that `start.bat` / `npm run dev` runs writes these files, so it works in any browser with no prompts. Set `BUDGET_BUCKETS_BACKUP_DIR` to back up somewhere else.

On startup the app merges the backup folder into the browser's copy, keeping the most recently edited version of each month. Clearing your browser data, or opening the app in a different browser, picks up where you left off. `backups/` is gitignored because it holds your real data.

The header shows the backup state. **More → Download backup** / **Restore from backup…** do the same by hand with a single JSON file (needed only when the app runs without the local server, e.g. as a static site).

## Input files

Both files can be CSV or XLSX. Drop them on the setup screen or use **Import**. When the columns are recognised, you get a one-line summary and a preview; otherwise (or via **Adjust columns**) you pick them yourself.

- **Budget**: a category column and an amount column. Repeated category names are merged; a `Total` row is skipped.
- **Transactions**: a description column, plus optional date and bank-category columns (the bank category is only shown as a hint). Amounts can be:
  - one column where spending is negative (most card exports),
  - one column where spending is positive, or
  - separate debit and credit columns.

Amounts are normalized so spending is positive. Money in (payments, refunds, income) is negative and starts in **Not spending** unless you untick that option; drag a real refund onto its bucket and it reduces that bucket's total.

## Sorting

| Action | How |
|---|---|
| Select | click · `Ctrl`+click to toggle · `Shift`+click for a range · `Ctrl+A` selects all visible unaccounted rows · `Esc` clears |
| Move the cursor | `↑` / `↓` (`Shift` extends the selection) · `Space` toggles the focused row |
| Assign | drag onto a bucket, or press `1`–`9` for the numbered buckets |
| Not spending | drag onto **Not spending**, or press `X` / `0` |
| Unassign | drag back onto the Unaccounted list, or press `Del` |
| Undo / redo | `Ctrl+Z` / `Ctrl+Shift+Z` (or `Ctrl+Y`), or **Undo** on the confirmation toast |
| Search | `/` |
| All shortcuts | `?` |

Click a bucket to expand it: edit its name and monthly budget, delete it, or drag its transactions out again. **Add bucket** covers spending your budget file didn't plan for.

Importing a new transactions file replaces the month's current one and clears its sorting. Importing a new budget keeps transactions in any bucket whose name still exists.

## History

A bucket-by-month grid of spent vs. budget (tinted blue when well under, red when over) and a chart of any row you click. Buckets are matched across months by name, so renaming a bucket starts a new row. Click a month's column header to open it.

## Export

- **This month**: transactions CSV (with a `Bucket` column; spending-positive amounts) and a budget summary CSV (budget, spent, remaining).
- **All months**: a history CSV (one row per bucket per month, ready for a pivot table) and every transaction from every month.

## Code map

- `src/lib/`: pure logic, all money in integer cents. `money.js` / `dates.js` parse cells, `mapping.js` guesses and applies column mappings, `totals.js` does the bucket math, `library.js` handles months, merging and history, `storage.js` / `backup.js` persist it, `readFile.js` reads CSV/XLSX (SheetJS loads only when an XLSX is opened).
- `src/state/session.js`: the open month's reducer with undo/redo history.
- `src/hooks/useLibrary.js`: loads the library, then autosaves and backs it up.
- `scripts/backupPlugin.js`: the Vite server plugin behind `/__backup`.
- `src/components/`: React UI; drag and drop is `@dnd-kit/core`.
- `test/`: Vitest unit tests for parsing, mapping, totals, the reducer, selection and the library.
