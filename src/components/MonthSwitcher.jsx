import { useState } from 'react'
import { monthName, monthProgress, orderedMonths } from '../lib/library.js'
import { CalendarIcon, CheckIcon, ChevronDownIcon, PencilIcon, PlusIcon, TrashIcon } from './icons.jsx'
import { cx, inputClass, MenuDivider, MenuItem, MenuLabel, popoverPanelClass, primaryButtonClass, usePopover } from './ui.jsx'

export default function MonthSwitcher({ library, onSwitch, onNewFromBudget, onNewBlank, onRename, onDelete }) {
  const { open, setOpen, ref } = usePopover()
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState('')
  const current = library.months[library.currentId]
  const months = orderedMonths(library)
  const progress = monthProgress(current)

  const close = () => {
    setOpen(false)
    setRenaming(false)
  }
  const act = fn => () => {
    close()
    fn()
  }

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="flex max-w-full min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-2 pl-2.5 text-left transition-colors hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800"
      >
        <CalendarIcon className="size-4 shrink-0 text-indigo-500" />
        <span className="min-w-0 truncate text-sm font-semibold">{monthName(current)}</span>
        {progress.total > 0 && <ProgressPill {...progress} />}
        <ChevronDownIcon className="size-3.5 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div role="menu" className={cx(popoverPanelClass, 'left-0 w-80 max-w-[calc(100vw-2rem)]')}>
          <MenuLabel>Your months</MenuLabel>
          <div className="max-h-72 overflow-y-auto">
            {months.map(m => {
              const p = monthProgress(m)
              const isCurrent = m.id === library.currentId
              return (
                <button
                  key={m.id}
                  type="button"
                  role="menuitem"
                  onClick={act(() => onSwitch(m.id))}
                  className={cx(
                    'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm',
                    isCurrent ? 'bg-indigo-50 dark:bg-indigo-950/50' : 'hover:bg-slate-100 dark:hover:bg-slate-800',
                  )}
                >
                  <span className="grid size-4 shrink-0 place-items-center text-indigo-600 dark:text-indigo-400">{isCurrent && <CheckIcon className="size-4" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{monthName(m)}</span>
                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                      {p.total ? `${p.total} transactions · ${m.session.buckets.length} buckets` : m.session.buckets.length ? `${m.session.buckets.length} buckets, no transactions yet` : 'Empty'}
                    </span>
                  </span>
                  {p.total > 0 && <ProgressPill {...p} />}
                </button>
              )
            })}
          </div>
          <MenuDivider />
          <MenuItem
            icon={<PlusIcon />}
            onClick={act(onNewFromBudget)}
            disabled={!current.session.buckets.length}
            detail="Same buckets and amounts, ready for the next statement"
          >
            New month from this budget
          </MenuItem>
          <MenuItem icon={<PlusIcon />} onClick={act(onNewBlank)}>
            New blank month
          </MenuItem>
          <MenuDivider />
          {renaming ? (
            <form
              className="flex gap-2 p-1.5"
              onSubmit={e => {
                e.preventDefault()
                onRename(draft.trim())
                close()
              }}
            >
              <input
                autoFocus
                className={cx(inputClass, 'min-w-0 flex-1')}
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder="Leave blank to name it by date"
                aria-label="Month name"
              />
              <button type="submit" className={primaryButtonClass}>
                Save
              </button>
            </form>
          ) : (
            <MenuItem
              icon={<PencilIcon />}
              onClick={() => {
                setDraft(current.name ?? '')
                setRenaming(true)
              }}
            >
              Rename this month
            </MenuItem>
          )}
          <MenuItem icon={<TrashIcon />} danger onClick={act(onDelete)}>
            Delete this month
          </MenuItem>
        </div>
      )}
    </div>
  )
}

function ProgressPill({ sorted, total }) {
  const done = sorted === total
  return (
    <span
      className={cx(
        'shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap tabular-nums',
        done ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
      )}
    >
      {done ? '✓ done' : `${sorted}/${total}`}
    </span>
  )
}
