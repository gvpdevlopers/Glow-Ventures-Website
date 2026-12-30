import ModuleState from "./ModuleState";
import { useId } from "react";
import { Check } from "lucide-react";
import { Link } from "react-router-dom";

/**
 * What needs someone, by kind: each group's first few records with who has it, the date that
 * matters and one step. groups: [{ key, title, count, to, rows: [{ id, to, title, detail, owner, action: { label, to } }] }].
 * Groups at zero are left out; when all are, one calm line says so.
 */
// failed: the orders never loaded, so say that (with Try again) instead of "nothing needs you".
export default function NeedsAttention({ title = "Needs attention", groups, loading = false, clear, failed = false, detail, onRetry }) {
  const id = useId();
  const shown = groups.filter((group) => group.count > 0);
  return <section className="dash-attention" aria-labelledby={id}>
    <div className="dash-section-header"><h2 id={id}>{title}</h2></div>
    {loading ? <div className="dash-panel dash-attention__loading" role="img" aria-label="Loading">
      {[0, 1, 2].map((index) => <span key={index} className="hub-skeleton" />)}
    </div>
      : failed ? <ModuleState compact what="orders" detail={detail} onRetry={onRetry} />
      : !shown.length ? <div className="dash-panel dash-attention__clear">
        <span className="dash-attention__tick"><Check size={15} strokeWidth={2.2} aria-hidden="true" /></span>
        <p>{clear}</p>
      </div>
        : <div className="dash-panel dash-attention__panel">
          {shown.map((group) => <div key={group.key} className="dash-attention__group">
            <div className="dash-attention__head">
              <h3>{group.title} <span className="dash-attention__count">{group.count.toLocaleString("en-IN")}</span></h3>
              {group.to && <Link to={group.to} className="dash-link">{group.count > group.rows.length ? `See all ${group.count.toLocaleString("en-IN")}` : "Open list"}</Link>}
            </div>
            <ul className="dash-attention__rows">
              {group.rows.map((row) => <li key={row.id} className="dash-attention__row">
                <Link to={row.to} className="dash-attention__main">
                  <span className="dash-attention__title">{row.title}</span>
                  <span className="dash-attention__detail">{row.detail}</span>
                </Link>
                <span className="dash-attention__owner" data-none={row.owner === "Not assigned" || undefined}>{row.owner}</span>
                <Link to={row.action.to} className="dashboard-action dashboard-action--secondary dashboard-action--compact dash-attention__act"
                  aria-label={`${row.action.label}: ${row.title}`}>{row.action.label}</Link>
              </li>)}
            </ul>
          </div>)}
        </div>}
  </section>;
}
