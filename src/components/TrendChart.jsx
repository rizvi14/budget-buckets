import { useLayoutEffect, useRef, useState } from 'react'
import { formatCents } from '../lib/money.js'

const HEIGHT = 240
const MARGIN = { top: 16, right: 12, bottom: 30, left: 60 }
const MAX_BAR = 24

// Columns of spending per month with each month's budget as a short marker line.
// Over-budget columns switch to the critical red; the legend and tooltip say so in words.
export default function TrendChart({ points }) {
  const wrap = useRef(null)
  const [width, setWidth] = useState(640)
  const [hover, setHover] = useState(null)

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const innerW = width - MARGIN.left - MARGIN.right
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom
  const { max, ticks } = niceScale(Math.max(1, ...points.flatMap(p => [p.spent ?? 0, p.budget ?? 0])))
  const y = v => MARGIN.top + innerH - (Math.max(0, v) / max) * innerH
  const band = innerW / Math.max(1, points.length)
  const barW = Math.min(MAX_BAR, band * 0.5)
  const labelEvery = Math.ceil(points.length / Math.max(1, Math.floor(innerW / 64)))

  const hovered = hover != null ? points[hover] : null

  return (
    <div ref={wrap} className="viz relative w-full">
      <svg width={width} height={HEIGHT} role="img" aria-label="Spending per month compared with the budget" className="block">
        {ticks.map(t => (
          <g key={t}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--viz-axis)' : 'var(--viz-grid)'} strokeWidth={1} />
            <text x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--viz-muted)" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {compactDollars(t)}
            </text>
          </g>
        ))}

        {points.map((p, i) => {
          const cx = MARGIN.left + band * i + band / 2
          const over = p.spent != null && p.budget != null && p.spent > p.budget
          const top = y(p.spent ?? 0)
          const h = MARGIN.top + innerH - top
          return (
            <g key={p.key}>
              {p.spent > 0 && <path d={roundedTop(cx - barW / 2, top, barW, h, Math.min(4, h))} fill={over ? 'var(--viz-over)' : 'var(--viz-spent)'} />}
              {p.budget != null && (
                <line
                  x1={cx - Math.min(band * 0.38, barW + 10)}
                  x2={cx + Math.min(band * 0.38, barW + 10)}
                  y1={y(p.budget)}
                  y2={y(p.budget)}
                  stroke="var(--viz-budget)"
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              )}
              {i % labelEvery === 0 && (
                <text x={cx} y={HEIGHT - 10} textAnchor="middle" fontSize={11} fill="var(--viz-muted)">
                  {truncate(p.label, Math.max(6, Math.floor(band / 7)))}
                </text>
              )}
              <rect
                x={MARGIN.left + band * i}
                y={MARGIN.top}
                width={band}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              />
            </g>
          )
        })}
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute z-10 w-48 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900"
          style={{
            left: Math.min(width - 196, Math.max(0, MARGIN.left + band * hover + band / 2 - 96)),
            top: 4,
          }}
        >
          <p className="mb-1 font-semibold text-slate-900 dark:text-slate-100">{hovered.fullLabel}</p>
          <Row label="Spent" value={hovered.spent == null ? '—' : formatCents(hovered.spent)} />
          <Row label="Budget" value={hovered.budget == null ? '—' : formatCents(hovered.budget)} />
          {hovered.spent != null && hovered.budget != null && (
            <p className="mt-1 font-medium text-slate-700 dark:text-slate-300">
              {hovered.spent > hovered.budget ? `▲ ${formatCents(hovered.spent - hovered.budget)} over` : `${formatCents(hovered.budget - hovered.spent)} under`}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function Row({ label, value }) {
  return (
    <p className="flex justify-between gap-3 text-slate-600 dark:text-slate-400">
      <span>{label}</span>
      <span className="text-slate-900 tabular-nums dark:text-slate-100">{value}</span>
    </p>
  )
}

// Square at the baseline, rounded at the data end.
function roundedTop(x, y, w, h, r) {
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

// About four ticks on round steps (1, 2, 2.5 or 5 times a power of ten), in cents.
function niceScale(maxCents) {
  const rough = maxCents / 4
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map(m => m * magnitude).find(s => s >= rough)
  const max = Math.ceil(maxCents / step) * step
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step)
  return { max, ticks }
}

function compactDollars(cents) {
  const dollars = cents / 100
  if (dollars >= 1000) return `$${Number((dollars / 1000).toFixed(2))}k`
  return `$${Math.round(dollars)}`
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
