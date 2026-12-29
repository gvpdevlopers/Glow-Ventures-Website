import { useId } from "react";
import { Link } from "react-router-dom";
import { useOnTabPage } from "../shell/tabPage";

// Brand pieces for the "Ink and tint" dashboards. Their look lives in styles/hub-brand.css.

const MODULES = new Set(["content", "ranking", "ctr", "relay", "cashbook", "hr", "tasks"]);

/** The module's tint as a small square. Decorative unless given a label. */
export function ModuleMark({ module, size = "md", label }) {
  const key = MODULES.has(module) ? module : null;
  return <span className={size === "lg" ? "hub-mark hub-mark--lg" : "hub-mark"}
    style={key ? { "--mark": `var(--tint-m-${key})` } : undefined}
    {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": "true" })} />;
}

/** A dot and a word. tone: good | warning | danger | info | active | neutral. */
export function StatusDot({ tone = "neutral", children }) {
  return <span className="hub-status" data-tone={tone}>{children}</span>;
}

const toPoints = (values, top, width, height) => {
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  return values.map((value, index) => `${(index * step).toFixed(1)},${(height - (value / top) * height).toFixed(1)}`).join(" ");
};

/**
 * A small trend line, with the period before as a dashed line. Both share one scale, so the
 * comparison is honest. `label` describes the trend for screen readers.
 */
export function Sparkline({ values = [], previous, label, height = 80 }) {
  const id = useId();
  const all = [...values, ...(previous || [])].filter((value) => Number.isFinite(value));
  if (values.length < 2 || !all.length) return null;
  const top = Math.max(...all) || 1;
  const width = 300;
  return <svg className="hub-spark" viewBox={`0 -4 ${width} ${height + 8}`} preserveAspectRatio="none" role="img"
    aria-labelledby={id} style={{ "--spark-h": `${height}px` }}>
    <title id={id}>{label}</title>
    {previous?.length > 1 && <polyline className="hub-spark__before" points={toPoints(previous, top, width, height)} vectorEffect="non-scaling-stroke" />}
    <polyline className="hub-spark__now" points={toPoints(values, top, width, height)} vectorEffect="non-scaling-stroke" />
  </svg>;
}

/** The legend under a Sparkline that has a "before" line. */
export function SparkLegend({ now = "This period", before = "Period before" }) {
  return <div className="hub-spark-legend" aria-hidden="true"><span>— {now}</span><span>- - {before}</span></div>;
}

const changeText = (now, before) => {
  if (!Number.isFinite(now) || !Number.isFinite(before) || before === 0) return null;
  const change = Math.round(((now - before) / Math.abs(before)) * 100);
  return change === 0 ? "No change" : `${change > 0 ? "+" : "\u2212"}${Math.abs(change)}%`;
};

/**
 * The one number that matters on a panel: label, the figure in the display face, its change on the
 * period before, and an optional trend. `value` is the text to show; `now`/`before` are the raw
 * numbers behind the change.
 */
export function HeroFigure({ label, value, now, before, beforeLabel = "the period before", hint, series, previousSeries, chartLabel, size = "l" }) {
  const change = changeText(now, before);
  return <div className="hub-hero-figure">
    <div className="hub-hero-figure__label">{label}</div>
    <div className={size === "m" ? "hub-figure-m" : "hub-figure-l"}>{value}</div>
    {(change || hint) && <div className="hub-hero-figure__change">
      {change && <><strong>{change}</strong> on {beforeLabel}</>}
      {change && hint && " · "}
      {hint}
    </div>}
    {series?.length > 1 && <div className="hub-hero-figure__spark">
      <Sparkline values={series} previous={previousSeries} label={chartLabel || `${label} over the period`} />
      {previousSeries?.length > 1 && <SparkLegend />}
    </div>}
  </div>;
}

/** One segment per piece of work; a done one fills with its module's tint. `label` reads the whole bar. */
export function SegmentBar({ segments = [], label }) {
  if (!segments.length) return null;
  return <div className="hub-segments" role="img" aria-label={label}>
    {segments.map((segment, index) => <span key={segment.key ?? index} className="hub-segments__item" data-done={segment.done ? "true" : "false"}
      style={MODULES.has(segment.module) ? { "--mark": `var(--tint-m-${segment.module})` } : undefined} />)}
  </div>;
}

/** Loading stand-in for the band's figures (and its day bar), in the same markup and type styles
    as the real ones, so the band keeps its height when the numbers arrive. */
export function BandFiguresPlaceholder({ count = 3, day = false, compact = false }) {
  const bit = (width) => <><span className="hub-skeleton hub-band-skeleton" style={{ width }} />&nbsp;</>;
  return <div aria-hidden="true">
    <ul className={compact ? "hub-band-figures hub-band-figures--compact" : "hub-band-figures"}>
      {Array.from({ length: count }, (_, index) => <li key={index} className="hub-band-figure">
        <span className="hub-band-figure__module">{bit("5rem")}</span>
        <span className="hub-band-figure__count hub-figure-l">{bit("1.2ch")}</span>
        <span className="hub-band-figure__label">{bit("8rem")}</span>
      </li>)}
    </ul>
    {day && <div className="hub-band__day">
      <span className="hub-skeleton hub-band-skeleton hub-band-skeleton--bar" />
      <p>{bit("7rem")}</p>
    </div>}
  </div>;
}

/**
 * The head of a work page: its name, one line on where things stand, the page's actions on the right
 * and, when given, a strip of figures under it. figures: [{ key, label, value, note?, to?, exact? }].
 * eyebrow: a small line above the name. updated: show "Updated …" beside a Refresh button in actions.
 * (Was the dark compact band, D4; the work pages moved to this light head in Dec 2026.)
 */
export function CompactBand({ title, line, figures = [], actions, loading = false, placeholders = 3, start = false, eyebrow, updated = false }) {
  // On a page the tabs already name, the title is kept for screen readers only.
  const hideTitle = useOnTabPage();
  return <header className={`hub-page-head${start ? " hub-page-head--start" : ""}${updated ? " hub-page-head--updated" : ""}${hideTitle ? " hub-page-head--untitled" : ""}`}>
    <div className="hub-page-head__top">
      <div className="min-w-0">
        {eyebrow && !hideTitle && <p className="hub-page-head__eyebrow">{eyebrow}</p>}
        <h1 className={hideTitle ? "sr-only" : "hub-page-head__title"}>{title}</h1>
        {line && <p className="hub-page-head__line" aria-live="polite">{line}</p>}
      </div>
      {actions && <div className="hub-page-head__actions">{actions}</div>}
    </div>
    {loading ? <ul className="hub-strip" aria-hidden="true">
      {Array.from({ length: placeholders }, (_, index) => <li key={index}><div className="hub-strip__item"><span className="hub-skeleton hub-strip__skeleton" /></div></li>)}
    </ul>
      : figures.length > 0 && <ul className="hub-strip">
        {figures.map((figure) => {
          const body = <>
            <span className="hub-strip__value"><span aria-hidden={figure.exact ? "true" : undefined}>{figure.value}</span>{figure.exact && <span className="sr-only">{figure.exact}</span>}</span>
            <span className="hub-strip__label">{figure.label}</span>
            {figure.note && <span className="hub-strip__note">{figure.note}</span>}
          </>;
          return <li key={figure.key}>{figure.to
            ? <Link to={figure.to} className="hub-strip__item">{body}</Link>
            : <div className="hub-strip__item">{body}</div>}</li>;
        })}
      </ul>}
  </header>;
}

/** The dark brand surface. Everything inside reads the on-ink colours. */
export function InkBand({ as: Tag = "section", className = "", children, ...rest }) {
  return <Tag className={`hub-ink ${className}`} {...rest}>{children}</Tag>;
}
