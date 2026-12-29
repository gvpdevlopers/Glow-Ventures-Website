import { Link } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react'

/** A bordered panel with a title row (Dec 2026 design). `action` sits at the right of the title. */
export function Panel({ title, action, children, className = '', titleId }) {
  return <section className={`rk-panel ${className}`} aria-labelledby={titleId}>
    {(title || action) && <div className="rk-panel__head">{title && <h2 id={titleId}>{title}</h2>}{action}</div>}
    {children}
  </section>
}

/** "View tracker →" style link for a panel head. */
export function PanelLink({ to, children }) {
  return <Link className="rk-panel__link" to={to}>{children}<ArrowRight size={15} aria-hidden="true" /></Link>
}

/**
 * A position change on a tint: green with an up arrow when the keyword moved up (a smaller position),
 * red with a down arrow when it fell, a dash when nothing changed or nothing can be compared.
 * `value` is previous minus current, so positive means improved.
 */
export function Delta({ value, plain = false }) {
  if (value == null || !Number.isFinite(value)) return <span className="rk-delta rk-delta--none" aria-label="No comparison">—</span>
  if (value === 0) return <span className="rk-delta rk-delta--none" aria-label="No change">—</span>
  const up = value > 0, size = Math.round(Math.abs(value) * 100) / 100
  return <span className={`rk-delta ${up ? 'rk-delta--up' : 'rk-delta--down'}${plain ? ' rk-delta--plain' : ''}`} aria-label={`${up ? 'Up' : 'Down'} ${size}`}>
    {up ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" />}{up ? '+' : '−'}{size}
  </span>
}

/** A tinted status word: success, warning, danger, info or quiet. */
export function Tag({ tone = 'quiet', dot = false, children }) {
  return <span className={`rk-tag rk-tag--${tone}`}>{dot && <i aria-hidden="true" />}{children}</span>
}

/**
 * How a headline number moved against the previous period of the same length. `goodWhen` says which way
 * is better ("up" for top-3 counts, "down" for an average position). Arrows show the number's direction.
 */
export function Shift({ diff, goodWhen = 'up' }) {
  if (diff == null || !Number.isFinite(diff)) return null
  const size = Math.round(Math.abs(diff) * 100) / 100
  if (!size) return <span className="rk-shift">No change</span>
  const up = diff > 0, good = (goodWhen === 'up') === up
  return <span className={`rk-shift ${good ? 'rk-shift--good' : 'rk-shift--bad'}`}><span aria-hidden="true">{up ? '▲' : '▼'}</span> {up ? '+' : '−'}{size}<span className="sr-only"> vs previous period</span></span>
}
