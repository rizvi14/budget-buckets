import MonthSwitcher from './MonthSwitcher.jsx'
import { CloudIcon, CloudOffIcon, DownloadIcon, HelpIcon, MoreIcon, RedoIcon, TrashIcon, UndoIcon, UploadIcon } from './icons.jsx'
import { buttonClass, cx, iconButtonClass, Menu, MenuDivider, MenuItem, MenuLabel } from './ui.jsx'

const TABS = [
  ['sort', 'Sort'],
  ['history', 'History'],
]

export default function Header({ library, session, tab, onTab, canUndo, canRedo, onUndo, onRedo, backup, months, actions }) {
  const hasTransactions = session.transactions.length > 0
  const hasBudget = session.buckets.length > 0

  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white shadow-sm" aria-hidden>
            B
          </span>
          <span className="hidden text-base font-semibold tracking-tight whitespace-nowrap sm:inline">Budget Buckets</span>
        </div>

        <MonthSwitcher library={library} {...months} />

        <nav className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800" aria-label="View">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onTab(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={cx(
                'rounded-md px-3 py-1 text-sm font-medium transition-colors',
                tab === id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
              )}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <BackupStatus backup={backup} />
          <span className="mx-1 hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-700" />
          <button type="button" className={iconButtonClass} onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
            <UndoIcon />
          </button>
          <button type="button" className={iconButtonClass} onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
            <RedoIcon />
          </button>
          <span className="mx-1 hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-700" />

          <Menu label="Import" icon={<UploadIcon />}>
            <MenuLabel>Into this month</MenuLabel>
            <MenuItem onClick={actions.importBudget} detail="Category and amount per row">
              Budget file…
            </MenuItem>
            <MenuItem onClick={actions.importTransactions} detail="Bank or card export, CSV or Excel">
              Transactions file…
            </MenuItem>
            <MenuDivider />
            <MenuItem onClick={actions.loadSample} detail="A made-up September to try things with">
              Sample data
            </MenuItem>
          </Menu>

          <Menu label="Export" icon={<DownloadIcon />}>
            <MenuLabel>This month</MenuLabel>
            <MenuItem onClick={actions.exportTransactions} disabled={!hasTransactions} detail="Each transaction with its bucket">
              Transactions CSV
            </MenuItem>
            <MenuItem onClick={actions.exportBudget} disabled={!hasBudget} detail="Budget, spent and remaining per bucket">
              Budget summary CSV
            </MenuItem>
            <MenuDivider />
            <MenuLabel>All months</MenuLabel>
            <MenuItem onClick={actions.exportHistory} detail="One row per bucket per month">
              History CSV
            </MenuItem>
            <MenuItem onClick={actions.exportAllTransactions} detail="Every transaction from every month">
              All transactions CSV
            </MenuItem>
          </Menu>

          <Menu title="More" icon={<MoreIcon />} buttonClassName={cx(buttonClass, 'px-2')}>
            <MenuItem icon={<DownloadIcon />} onClick={actions.downloadBackup} detail="A single file with every month">
              Download backup
            </MenuItem>
            <MenuItem icon={<UploadIcon />} onClick={actions.restoreBackup} detail="Adds months from a backup file">
              Restore from backup…
            </MenuItem>
            <MenuDivider />
            <MenuItem icon={<HelpIcon />} onClick={actions.showShortcuts}>
              Keyboard shortcuts
            </MenuItem>
            <MenuItem icon={<TrashIcon />} danger onClick={actions.clearMonth} disabled={!hasTransactions && !hasBudget}>
              Clear this month
            </MenuItem>
          </Menu>
        </div>
      </div>
    </header>
  )
}

function BackupStatus({ backup }) {
  if (backup.state === 'saved') {
    const time = new Date(backup.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    return (
      <span className="flex items-center gap-1.5 rounded-full px-2 py-1 text-xs text-emerald-700 dark:text-emerald-400" title={`Autosaved in this browser and backed up to ${backup.dir}`}>
        <CloudIcon className="size-4" />
        <span className="hidden whitespace-nowrap md:inline">Backed up {time}</span>
      </span>
    )
  }
  if (backup.state === 'saving' || backup.state === 'idle') {
    return (
      <span className="flex items-center gap-1.5 px-2 py-1 text-xs text-slate-500" title="Saving">
        <CloudIcon className="size-4" />
        <span className="hidden whitespace-nowrap md:inline">Saving…</span>
      </span>
    )
  }
  const unavailable = backup.state === 'unavailable'
  return (
    <span
      className={cx(
        'flex items-center gap-1.5 rounded-full px-2 py-1 text-xs',
        unavailable ? 'text-amber-700 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400',
      )}
      title={
        unavailable
          ? 'Saved in this browser only. Start the app with start.bat (or npm run dev) to also back up to the backups folder, or use More → Download backup.'
          : `Backup failed: ${backup.message}. Your work is still saved in this browser.`
      }
    >
      <CloudOffIcon className="size-4" />
      <span className="hidden whitespace-nowrap md:inline">{unavailable ? 'Browser only' : 'Backup failed'}</span>
    </span>
  )
}
