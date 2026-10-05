import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDownIcon, UploadIcon, XIcon } from './icons.jsx'

export const cx = (...classes) => classes.filter(Boolean).join(' ')

export const buttonClass =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:disabled:hover:bg-slate-900'

export const primaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-indigo-600'

export const iconButtonClass =
  'inline-flex size-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'

export const linkButtonClass = 'font-medium text-indigo-600 underline-offset-2 hover:underline dark:text-indigo-400'

export const inputClass =
  'rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100'

export const cardClass = 'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900'

export const ACCEPTED_FILES = '.csv,.xlsx,.xls,.xlsm,text/csv'

export function Kbd({ children }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-slate-300 bg-white px-1 font-mono text-[11px] leading-none text-slate-600 shadow-[0_1px_0_rgb(0_0_0/0.08)] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
      {children}
    </kbd>
  )
}

// A hidden file input and a function that opens it. Lives outside menus so the input
// survives the menu closing before the browser reports the chosen file.
export function useFilePicker(onFile, accept = ACCEPTED_FILES) {
  const ref = useRef(null)
  const input = (
    <input
      ref={ref}
      type="file"
      accept={accept}
      hidden
      onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) onFile(file)
      }}
    />
  )
  return [input, () => ref.current?.click()]
}

// Open/close state for a popover that closes on outside click and Escape.
export function usePopover() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const onPointer = e => {
      if (!ref.current?.contains(e.target)) setOpen(false)
    }
    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])
  return { open, setOpen, ref }
}

export const popoverPanelClass =
  'absolute top-full z-30 mt-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/40'

export function Menu({ label, icon, title, align = 'right', buttonClassName = buttonClass, children }) {
  const { open, setOpen, ref } = usePopover()
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className={buttonClassName}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label ? undefined : title}
        title={title}
        onClick={() => setOpen(o => !o)}
      >
        {icon}
        {label}
        {label && <ChevronDownIcon className="size-3.5 text-slate-400" />}
      </button>
      {open && (
        <div role="menu" className={cx(popoverPanelClass, 'w-64', align === 'right' ? 'right-0' : 'left-0')} onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  )
}

export function MenuItem({ onClick, icon, children, detail, disabled, danger }) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        danger
          ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50'
          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800',
      )}
    >
      {icon && <span className="mt-0.5 shrink-0 text-slate-400">{icon}</span>}
      <span className="min-w-0">
        <span className="block">{children}</span>
        {detail && <span className="block text-xs text-slate-500 dark:text-slate-400">{detail}</span>}
      </span>
    </button>
  )
}

export function MenuLabel({ children }) {
  return <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{children}</div>
}

export function MenuDivider() {
  return <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
}

export function Modal({ title, onClose, children, footer, size = 'max-w-lg' }) {
  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4 backdrop-blur-[2px]" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('flex max-h-[90vh] w-full flex-col overflow-hidden', cardClass, 'shadow-2xl', size)}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" className={cx(iconButtonClass, '-mt-1 -mr-2')} onClick={onClose} aria-label="Close">
            <XIcon />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">{footer}</div>}
      </div>
    </div>
  )
}

// A dashed target that takes a file dropped from Explorer or opens the file browser on click.
export function DropZone({ onFile, title, hint = 'CSV or Excel · drop it here or click to browse', compact = false }) {
  const [over, setOver] = useState(false)
  const [input, open] = useFilePicker(onFile)
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          open()
        }
      }}
      onDragOver={e => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={e => {
        e.preventDefault()
        setOver(false)
        const file = e.dataTransfer.files?.[0]
        if (file) onFile(file)
      }}
      className={cx(
        'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 border-dashed text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
        compact ? 'px-4 py-4' : 'px-6 py-8',
        over
          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40'
          : 'border-slate-300 bg-slate-50/80 hover:border-indigo-400 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:bg-indigo-950/30',
      )}
    >
      <span className="grid size-10 place-items-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
        <UploadIcon className="size-5" />
      </span>
      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</span>
      <span className="text-xs text-slate-500 dark:text-slate-400">{hint}</span>
      {input}
    </div>
  )
}

// One toast at a time; a new one replaces the old. Hover pauses the timer.
export function Toast({ toast, onClose }) {
  const [hovered, setHovered] = useState(false)
  useEffect(() => {
    if (!toast || hovered) return
    const timer = setTimeout(onClose, toast.duration ?? 5000)
    return () => clearTimeout(timer)
  }, [toast, hovered, onClose])

  if (!toast) return null
  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-4 z-40 flex justify-center sm:inset-x-auto sm:right-5 sm:bottom-5 sm:justify-end">
      <div
        role="status"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="toast-in pointer-events-auto flex max-w-md items-center gap-3 rounded-xl bg-slate-900 py-2.5 pr-2 pl-4 text-sm text-white shadow-xl shadow-slate-900/20 dark:bg-slate-100 dark:text-slate-900"
      >
        <span className="min-w-0">{toast.message}</span>
        {toast.action && (
          <button
            type="button"
            className="shrink-0 rounded-md px-2 py-1 font-semibold text-indigo-300 hover:bg-white/10 dark:text-indigo-600 dark:hover:bg-slate-900/10"
            onClick={() => {
              toast.action.run()
              onClose()
            }}
          >
            {toast.action.label}
          </button>
        )}
        <button type="button" className="shrink-0 rounded-md p-1 text-slate-400 hover:text-white dark:hover:text-slate-900" onClick={onClose} aria-label="Dismiss">
          <XIcon className="size-3.5" />
        </button>
      </div>
    </div>
  )
}

export function useToast() {
  const [toast, setToast] = useState(null)
  const notify = useCallback(t => setToast({ ...t, id: Math.random() }), [])
  const close = useCallback(() => setToast(null), [])
  return { toast, notify, close }
}
