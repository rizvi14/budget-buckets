import { Kbd, Modal } from './ui.jsx'

const GROUPS = [
  [
    'Select',
    [
      [['Click'], 'Select one transaction'],
      [['Ctrl', 'Click'], 'Add or remove one'],
      [['Shift', 'Click'], 'Select a range'],
      [['Ctrl', 'A'], 'Select every visible unaccounted transaction'],
      [['↑'], ['↓'], 'Move up and down'],
      [['Shift', '↑'], 'Grow the selection'],
      [['Space'], 'Add or remove the highlighted one'],
      [['Esc'], 'Clear the selection'],
    ],
  ],
  [
    'Move',
    [
      [['Drag'], 'Drop onto a bucket, Not spending, or back onto Unaccounted'],
      [['1'], ['9'], 'Send to bucket 1 to 9'],
      [['X'], 'Send to Not spending'],
      [['Del'], 'Send back to Unaccounted'],
    ],
  ],
  [
    'Other',
    [
      [['Ctrl', 'Z'], 'Undo'],
      [['Ctrl', 'Shift', 'Z'], 'Redo'],
      [['/'], 'Search'],
      [['?'], 'Show this list'],
    ],
  ],
]

export default function ShortcutsDialog({ onClose }) {
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose}>
      <div className="space-y-5">
        {GROUPS.map(([title, rows]) => (
          <section key={title}>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{title}</h3>
            <dl className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map(row => {
                const description = row.at(-1)
                const combos = row.slice(0, -1)
                return (
                  <div key={description} className="flex items-center justify-between gap-4 py-1.5 text-sm">
                    <dt className="order-2 flex shrink-0 items-center gap-1 text-xs text-slate-400">
                      {combos.map((combo, i) => (
                        <span key={i} className="flex items-center gap-1">
                          {i > 0 && <span>–</span>}
                          {combo.map((key, j) => (
                            <span key={key} className="flex items-center gap-1">
                              {j > 0 && <span>+</span>}
                              <Kbd>{key}</Kbd>
                            </span>
                          ))}
                        </span>
                      ))}
                    </dt>
                    <dd className="order-1 text-slate-700 dark:text-slate-300">{description}</dd>
                  </div>
                )
              })}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  )
}
