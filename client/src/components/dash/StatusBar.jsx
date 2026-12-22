import { useState } from "react";
import { Link } from "react-router-dom";

/**
 * One bar split by count, with a legend under it: how a set of items divides by status at a glance.
 * `segments` is [{ key, label, value, tone, to? }]; tone is one of neutral, info, progress, warning, success, muted.
 * Pointing at a segment or its legend entry highlights that part; with `to` both open the filtered list.
 */
export default function StatusBar({ segments, label, loading = false }) {
  const [active, setActive] = useState(null);
  const shown = segments.filter((segment) => segment.value > 0);
  const total = shown.reduce((sum, segment) => sum + segment.value, 0);
  if (loading) return <div className="dash-statusbar" aria-busy="true"><div className="dash-statusbar__track hub-skeleton" /></div>;
  if (!total) return null;
  const props = (segment, className, style) => ({
    className: `${className}${active === segment.key ? " is-active" : ""}`, style, "data-tone": segment.tone,
    onPointerEnter: () => setActive(segment.key), onPointerLeave: () => setActive(null),
    onFocus: () => setActive(segment.key), onBlur: () => setActive(null),
  });
  const item = (segment, className, children, style, extra = {}) => segment.to
    ? <Link key={segment.key} to={segment.to} {...props(segment, className, style)} {...extra}>{children}</Link>
    : <span key={segment.key} {...props(segment, className, style)} {...extra}>{children}</span>;
  return (
    <figure className="dash-statusbar" aria-label={label} data-active={active || undefined}>
      <div className="dash-statusbar__track" aria-hidden="true">
        {shown.map((segment) => item(segment, "dash-statusbar__seg", null, { flexGrow: segment.value }, { tabIndex: -1 }))}
      </div>
      <figcaption>
        <ul className="dash-statusbar__legend">
          {shown.map((segment) => (
            <li key={segment.key}>
              {item(segment, "dash-statusbar__key", <>
                <span className="dash-statusbar__dot" aria-hidden="true" />
                <span>{segment.label}</span>
                <span className="dash-statusbar__count">{segment.value.toLocaleString("en-IN")}</span>
                <span className="dash-statusbar__share">{Math.round((segment.value / total) * 100)}%</span>
              </>)}
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
