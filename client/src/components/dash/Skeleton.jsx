import "./skeleton.css";

// One way to show loading in every dashboard and module: grey shapes in the layout of what is
// coming, never a logo or a "Loading…" line. Each loading block is one status for screen readers.

const COLS = { 1: "1fr", 2: "2fr 1fr", 3: "2fr 1fr 1fr", 4: "2fr 1fr 1fr 1fr", 5: "2fr 1.2fr 1fr 1fr 1fr", 6: "2fr 1.2fr 1fr 1fr 1fr 1fr" };
const widths = [72, 48, 60, 40, 55, 66, 44];
const w = (index, base = 0) => `${widths[(index + base) % widths.length]}%`;

function Status({ label, className, style, children }) {
  return <div className={className} style={style} role="status" aria-label={label}>{children}</div>;
}

/** One grey shape. `inline` sits in a line of text. */
export function Skeleton({ width, height, inline = false, className = "", style }) {
  return <span aria-hidden="true" className={`hub-skeleton ${inline ? "sk-inline" : "sk-block"} ${className}`} style={{ width, height, ...style }} />;
}

/** A grey line in place of a sentence (a page's summary line, a count). Screen readers hear `label`. */
export function SkeletonLine({ label = "Loading", width = "14rem" }) {
  return <><span className="sr-only">{label}</span><Skeleton inline width={width} /></>;
}

/** A few lines of text. */
export function SkeletonText({ lines = 3, label = "Loading", className = "" }) {
  return <Status label={label} className={`sk-text ${className}`}>
    {Array.from({ length: lines }, (_, index) => <Skeleton key={index} width={index === lines - 1 && lines > 1 ? "45%" : w(index, 2)} />)}
  </Status>;
}

/** A row of figure cards. */
export function SkeletonStats({ count = 4, label = "Loading figures" }) {
  return <Status label={label} className="sk-stats">
    {Array.from({ length: count }, (_, index) => <div key={index} className="sk-stat"><Skeleton /><Skeleton /></div>)}
  </Status>;
}

/** A table: header and rows, in a bordered panel unless `bare`. */
export function SkeletonTable({ rows = 6, columns = 4, label = "Loading", bare = false, className = "" }) {
  const cols = Math.max(1, Math.min(6, columns));
  return <Status label={label} className={`sk-table${bare ? " sk-table--bare" : ""} ${className}`} style={{ "--sk-cols": COLS[cols] }}>
    <div className="sk-table__head" aria-hidden="true">{Array.from({ length: cols }, (_, c) => <Skeleton key={c} className={c > 1 ? "sk-hide-sm" : ""} />)}</div>
    {Array.from({ length: rows }, (_, r) => <div key={r} className="sk-table__row" aria-hidden="true">
      {Array.from({ length: cols }, (_, c) => <Skeleton key={c} width={c === 0 ? w(r) : w(r + c, 3)} className={c > 1 ? "sk-hide-sm" : ""} />)}
    </div>)}
  </Status>;
}

/** Rows for an existing table's <tbody> while it loads. */
export function SkeletonTableRows({ rows = 5, columns = 4, label = "Loading" }) {
  return Array.from({ length: rows }, (_, r) => <tr key={r} className="sk-tr" {...(r === 0 ? { role: "status", "aria-label": label } : { "aria-hidden": "true" })}>
    {Array.from({ length: columns }, (_, c) => <td key={c}><Skeleton width={c === 0 ? w(r) : w(r + c, 3)} /></td>)}
  </tr>);
}

/** A chart area. */
export function SkeletonChart({ height = 240, label = "Loading chart" }) {
  return <Status label={label}><Skeleton className="sk-chart" height={height} /></Status>;
}

/** A panel with a title and a few lines. */
export function SkeletonPanel({ lines = 4, label = "Loading", className = "" }) {
  return <Status label={label} className={`sk-panel ${className}`}>
    <Skeleton width="35%" height="1.125rem" />
    {Array.from({ length: lines }, (_, index) => <Skeleton key={index} width={w(index, 1)} />)}
  </Status>;
}

/**
 * A whole page while it (or its module) loads: a header, optional figures and a table.
 * `overlay` covers a module frame until the frame's first screen is ready.
 */
export function SkeletonPage({ label = "Loading", header = true, stats = 0, rows = 6, columns = 4, chart = false, overlay = false }) {
  // The page's real heading isn't there yet; this one names what is loading for screen readers.
  return <div className={overlay ? "sk-overlay" : undefined}>
    {header && <h1 className="sr-only">{label}</h1>}
    <Status label={label} className="sk-page">
      {header && <div className="sk-page__head" aria-hidden="true"><Skeleton className="sk-page__title" /><Skeleton className="sk-page__line" /></div>}
      {stats > 0 && <div className="sk-stats" aria-hidden="true">{Array.from({ length: stats }, (_, index) => <div key={index} className="sk-stat"><Skeleton /><Skeleton /></div>)}</div>}
      {chart && <Skeleton className="sk-chart" height={220} />}
      {rows > 0 && <div aria-hidden="true"><SkeletonTableBody rows={rows} columns={columns} /></div>}
    </Status>
  </div>;
}

// The table shape without its own status (the page already has one).
function SkeletonTableBody({ rows, columns }) {
  const cols = Math.max(1, Math.min(6, columns));
  return <div className="sk-table" style={{ "--sk-cols": COLS[cols] }}>
    <div className="sk-table__head">{Array.from({ length: cols }, (_, c) => <Skeleton key={c} className={c > 1 ? "sk-hide-sm" : ""} />)}</div>
    {Array.from({ length: rows }, (_, r) => <div key={r} className="sk-table__row">
      {Array.from({ length: cols }, (_, c) => <Skeleton key={c} width={c === 0 ? w(r) : w(r + c, 3)} className={c > 1 ? "sk-hide-sm" : ""} />)}
    </div>)}
  </div>;
}

/** The dashboard frame (ink top bar) with a page inside, for sign-in checks before the shell exists. */
export function SkeletonShell({ label = "Loading" }) {
  return <div className="sk-shell">
    <div className="sk-shell__top" aria-hidden="true"><Skeleton width="7rem" /><Skeleton width="min(28rem, 40%)" className="sk-hide-sm" /></div>
    <main className="sk-shell__body"><SkeletonPage label={label} /></main>
  </div>;
}
