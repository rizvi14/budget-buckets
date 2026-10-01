# Budget Buckets

Load a budget and a bank/card export, then drag every transaction into the budget bucket it belongs to. Each bucket fills live as you go, turns red when it goes over, and a running **Unaccounted** total shows what's still left to sort.

Everything runs in the browser. Files are parsed locally and never uploaded anywhere; progress autosaves to `localStorage`.

## Run it

On Windows, double-click **`start.bat`**. It installs dependencies on first run, starts the app and opens it in your browser. Close the window to stop it.

Or from a terminal:

```bash
npm install
npm run dev        # http://localhost:5180 (fixed, so autosaved progress is always found)
npm test           # unit tests (Vitest)
npm run build      # static site in dist/
```

Click **Load sample** to try it with the files in `public/samples/`.

## Input files

Both files can be CSV or XLSX. On import you map the columns and see a live preview before anything is loaded.

- **Budget**: a category column and an amount column. Repeated category names are merged; a `Total` row is skipped.
- **Transactions**: a description column, plus optional date and bank-category columns (the bank category is only shown as a hint). Amounts can be:
  - one column where spending is negative (most card exports),
  - one column where spending is positive, or
  - separate debit and credit columns.

Amounts are normalized so spending is positive. Money in (payments, refunds, income) is negative and starts in **Excluded** unless you untick that option; drag a real refund into its bucket and it reduces that bucket's total.

## Using it

| Action | How |
|---|---|
| Select | click · `Ctrl`+click to toggle · `Shift`+click for a range · `Ctrl+A` selects all visible unaccounted rows · `Esc` clears |
| Move the cursor | `↑` / `↓` (`Shift` extends the selection) · `Space` toggles the focused row |
| Assign | drag onto a bucket, or press `1`–`9` for the numbered buckets |
| Exclude | drag onto **Excluded**, or press `X` / `0` |
| Unassign | drag back onto the Unaccounted list, or press `Del` |
| Undo / redo | `Ctrl+Z` / `Ctrl+Shift+Z` (or `Ctrl+Y`) |
| Search | `/` |

Click a bucket to expand it: edit its name and budget, delete it, or drag its transactions out again. **+ Add bucket** covers spending your budget file didn't plan for.

Importing a new transactions file replaces the current one and clears assignments. Importing a new budget keeps transactions in any bucket whose name still exists.

## Export

- **Export transactions**: the transactions as CSV with a `Bucket` column (`Excluded` or blank for unassigned). Amounts are spending-positive.
- **Export budget**: each bucket's budget, spent and remaining.

## Code map

- `src/lib/`: pure logic, all money in integer cents. `money.js` / `dates.js` parse cells, `mapping.js` guesses and applies column mappings, `totals.js` does the bucket math, `readFile.js` reads CSV/XLSX (SheetJS is loaded only when an XLSX is opened).
- `src/state/session.js`: the session reducer with undo/redo history.
- `src/components/`: React UI; drag and drop is `@dnd-kit/core`.
- `test/`: Vitest unit tests for parsing, mapping, totals, the reducer and selection.
