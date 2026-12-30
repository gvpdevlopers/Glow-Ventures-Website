// The Dec 2026 CTR design: sub-tabs, cards, figures with their change, the trend chart, bar lists,
// status pills, the stat strip, the detail panel and platform marks. Styles: ../redesign.css.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import StatusSelect from "./StatusSelect";
import { ACCOUNT_STATUS, formatRate, percent, useSubPages } from "../utils/screens";

/* ---------- Sub-tabs: the pages one hub tab holds (Analytics, Accounts) ---------- */

export function SubTabs({ group, label }) {
  const pages = useSubPages(group);
  if (pages.length < 2) return null;
  return <nav className="v2-subtabs" aria-label={label}>
    {pages.map(([to, text]) => <NavLink key={to} to={to} end className="v2-subtab">{text}</NavLink>)}
  </nav>;
}

/* ---------- Containers ---------- */

export function Card({ title, id, actions, children, className = "", flush = false }) {
  const generated = useId();
  const headingId = id || generated;
  return <section className={`v2-card${flush ? " v2-card--flush" : ""} ${className}`} aria-labelledby={title ? headingId : undefined}>
    {(title || actions) && <div className="v2-card__head">
      {title && <h2 id={headingId} className="v2-card__title">{title}</h2>}
      {actions && <div className="v2-card__actions">{actions}</div>}
    </div>}
    {children}
  </section>;
}

/* ---------- Figures ---------- */

/** One figure: { label, value, change?: { text, direction: "up"|"down"|"flat", good?: boolean, note } } */
export function Kpis({ items, loading = false, label }) {
  return <dl className="v2-kpis" aria-label={label} data-count={items.length}>
    {items.map((item) => <div key={item.label} className="v2-kpi">
      <dt>{item.label}</dt>
      <dd className="v2-kpi__value">{loading ? "—" : item.value ?? "—"}</dd>
      {!loading && item.change && <dd className="v2-kpi__change">
        <span className="v2-change" data-tone={item.change.direction === "flat" ? "flat" : item.change.good === false ? "bad" : item.change.good ? "good" : "flat"}>
          {item.change.direction === "up" ? <ArrowUp size={13} aria-hidden="true" /> : item.change.direction === "down" ? <ArrowDown size={13} aria-hidden="true" /> : null}
          {item.change.text}
        </span>
        {item.change.note && <span className="v2-kpi__note">{item.change.note}</span>}
      </dd>}
      {!loading && item.hint && <dd className="v2-kpi__note">{item.hint}</dd>}
    </div>)}
  </dl>;
}

/** "4 accounts | ● 3 working | ● 1 needs attention". items: [{ value, label, tone? }] */
export function StatStrip({ items, label }) {
  return <dl className="v2-strip" aria-label={label}>
    {items.map((item) => <div key={item.label} className="v2-strip__item">
      {item.tone && <span className="v2-dot" data-tone={item.tone} aria-hidden="true" />}
      <dd>{item.value}</dd><dt>{item.label}</dt>
    </div>)}
  </dl>;
}

/* ---------- Pills, marks, avatars ---------- */

export function Pill({ tone = "neutral", children, dot = false }) {
  return <span className="v2-pill" data-tone={tone}>{dot && <span className="v2-dot" data-tone={tone} aria-hidden="true" />}{children}</span>;
}

export function AccountStatus({ status }) {
  const info = ACCOUNT_STATUS[status] || { label: String(status || "Unknown").replaceAll("_", " "), tone: "neutral" };
  return <Pill tone={info.tone} dot>{info.label}</Pill>;
}

/** The status dropdown for an account or a Quora profile. */
export function StatusField({ value, onChange, disabled, label }) {
  return <StatusSelect aria-label={label} disabled={disabled} value={value} onChange={onChange}>
    <option value="working">Working</option><option value="suspicious">Suspicious</option><option value="not_working">Not working</option>
  </StatusSelect>;
}

export function Initials({ name, tone }) {
  const letters = String(name || "?").replace(/^[@u/]+/i, "").split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
  return <span className="v2-initials" data-tone={tone} aria-hidden="true">{letters}</span>;
}

/** Plain outline marks for each platform, drawn to sit next to its name. */
export function PlatformMark({ platform, size = 18 }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, className: "v2-mark" };
  if (platform === "instagram") return <svg {...common}><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="3.8" /><circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" stroke="none" /></svg>;
  if (platform === "reddit") return <svg {...common}><ellipse cx="12" cy="14" rx="7.5" ry="5.2" /><circle cx="18.5" cy="6.5" r="1.6" /><path d="M12 8.8 13.2 4l5.3 2.5" /><circle cx="9.2" cy="13.5" r="0.9" fill="currentColor" stroke="none" /><circle cx="14.8" cy="13.5" r="0.9" fill="currentColor" stroke="none" /><path d="M9.5 16.4c1.5 1 3.5 1 5 0" /></svg>;
  if (platform === "quora") return <svg {...common}><circle cx="11.5" cy="11" r="7" /><path d="m13.5 15 4 5" /></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>;
}

/* ---------- Detail panel ---------- */

export function Detail({ mark, title, subtitle, onClose, children, footer, menu }) {
  return <aside className="v2-detail" aria-label={`${title} details`}>
    <div className="v2-detail__head">
      {mark}
      <div className="v2-detail__who"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {menu}
      {onClose && <button type="button" className="v2-icon-btn v2-detail__close" onClick={onClose} aria-label="Close details"><X size={17} /></button>}
    </div>
    <dl className="v2-detail__rows">{children}</dl>
    {footer && <div className="v2-detail__foot">{footer}</div>}
  </aside>;
}
export function DetailRow({ icon: Icon, label, children }) {
  return <div className="v2-detail__row">
    <dt>{Icon && <Icon size={16} aria-hidden="true" />}{label}</dt>
    <dd>{children}</dd>
  </div>;
}

/* ---------- Charts ---------- */


/** Nice round top for an axis holding values up to `max` (rates 0–1). */
function axisTop(max) {
  if (!(max > 0)) return 1;
  const steps = [0.05, 0.1, 0.2, 0.25, 0.5, 1];
  return steps.find((step) => step >= max) || 1;
}

/**
 * A line chart of rates (0–1) by day or week. series: [{ name, values: (number|null)[], tone: "ink"|"green"|"grey", dashed? }].
 * Hover or focus shows every series for that point; the values are also in a table for screen readers.
 */
export function TrendChart({ series, labels, title, height = 240, format = formatRate, emptyText = "No verified checks in this period yet." }) {
  const [active, setActive] = useState(null);
  const box = useRef(null);
  // Drawn at the plot's real width, so labels keep their size on any screen.
  const [width, setWidth] = useState(760);
  const hasData = series.some((line) => line.values.some((value) => value != null));
  useEffect(() => {
    const plot = box.current;
    if (!plot || typeof ResizeObserver !== "function") return undefined;
    const observer = new ResizeObserver(([entry]) => { const next = Math.round(entry.contentRect.width); if (next > 0) setWidth(next); });
    observer.observe(plot);
    return () => observer.disconnect();
  }, [hasData]);
  const pad = { top: 16, right: 20, bottom: 30, left: 48 };
  const values = series.flatMap((line) => line.values.filter((value) => value != null));
  const top = axisTop(Math.max(0, ...values) * 1.15);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((share) => share * top);
  const x = (index) => pad.left + (labels.length < 2 ? (width - pad.left - pad.right) / 2 : (index / (labels.length - 1)) * (width - pad.left - pad.right));
  const y = (value) => pad.top + (1 - value / top) * (height - pad.top - pad.bottom);
  const every = Math.max(1, Math.ceil(labels.length / 8));
  const paths = useMemo(() => series.map((line) => {
    let d = ""; let pen = false;
    line.values.forEach((value, index) => {
      if (value == null) { pen = false; return; }
      d += `${pen ? "L" : "M"}${x(index).toFixed(1)},${y(value).toFixed(1)}`;
      pen = true;
    });
    return d;
  }), [series, labels.length, top, height, width]);
  const pick = (event) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const position = ((event.clientX - rect.left) / rect.width) * width;
    const index = Math.round(((position - pad.left) / (width - pad.left - pad.right)) * (labels.length - 1));
    setActive(Math.max(0, Math.min(labels.length - 1, index)));
  };
  const last = series[0].values.reduce((found, value, index) => (value != null ? index : found), -1);
  if (!values.length) return <p className="v2-empty">{emptyText}</p>;
  return <figure className="v2-chart">
    <figcaption className="sr-only">{title}</figcaption>
    {series.length > 1 && <ul className="v2-legend" aria-hidden="true">{series.map((line) => <li key={line.name} data-tone={line.tone} data-dashed={line.dashed || undefined}><span className="v2-legend__swatch" />{line.name}</li>)}</ul>}
    <div className="v2-chart__plot" ref={box} onPointerMove={pick} onPointerLeave={() => setActive(null)}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title} width={width} height={height}>
        {ticks.map((tick) => <g key={tick}><line className="v2-chart__grid" x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} /><text className="v2-chart__tick" x={pad.left - 8} y={y(tick) + 4} textAnchor="end">{percent(tick, top < 0.1 ? 1 : 0)}</text></g>)}
        {labels.map((label, index) => index === labels.length - 1 || (index % every === 0 && labels.length - 1 - index >= Math.ceil(every * 0.6)) ? <text key={label + index} className="v2-chart__tick" x={x(index)} y={height - 8} textAnchor={index === 0 ? "start" : index === labels.length - 1 ? "end" : "middle"}>{label}</text> : null)}
        {active != null && <line className="v2-chart__cursor" x1={x(active)} x2={x(active)} y1={pad.top} y2={height - pad.bottom} />}
        {series.map((line, index) => <path key={line.name} d={paths[index]} className="v2-chart__line" data-tone={line.tone} data-dashed={line.dashed || undefined} />)}
        {series.map((line) => line.values.length <= 16 && line.values.map((value, index) => value == null ? null : <circle key={`${line.name}${index}`} cx={x(index)} cy={y(value)} r="3.5" className="v2-chart__dot" data-tone={line.tone} />))}
        {last >= 0 && <circle cx={x(last)} cy={y(series[0].values[last])} r="5" className="v2-chart__end" data-tone={series[0].tone} />}
      </svg>
      {active != null && <div className="v2-chart__tip" style={{ left: `${(x(active) / width) * 100}%` }} role="presentation">
        <strong>{labels[active]}</strong>
        {series.map((line) => <span key={line.name} data-tone={line.tone}><i aria-hidden="true" />{line.name}: {format(line.values[active])}</span>)}
      </div>}
      {last >= 0 && active == null && <span className="v2-chart__flag" style={{ left: `${(x(last) / width) * 100}%`, top: `${(y(series[0].values[last]) / height) * 100}%` }} aria-hidden="true">{format(series[0].values[last])}</span>}
    </div>
    <table className="sr-only"><caption>{title}</caption><thead><tr><th scope="col">Period</th>{series.map((line) => <th key={line.name} scope="col">{line.name}</th>)}</tr></thead>
      <tbody>{labels.map((label, index) => <tr key={label + index}><th scope="row">{label}</th>{series.map((line) => <td key={line.name}>{format(line.values[index])}</td>)}</tr>)}</tbody></table>
  </figure>;
}

/** Horizontal bars, longest first: [{ label, value (0–1), text, note? }]. The first bar is ink, the rest grey. */
export function BarList({ items, label, emptyText }) {
  if (!items.length) return <p className="v2-empty">{emptyText}</p>;
  return <ul className="v2-bars" aria-label={label}>
    {items.map((item, index) => <li key={item.label + index}>
      <span className="v2-bars__label">{item.label}{item.note && <small>{item.note}</small>}</span>
      <span className="v2-bars__track" aria-hidden="true"><span className="v2-bars__fill" data-first={index === 0 || undefined} style={{ width: `${Math.max(2, Math.min(100, item.value * 100))}%` }} /></span>
      <span className="v2-bars__value">{item.text}</span>
    </li>)}
  </ul>;
}
