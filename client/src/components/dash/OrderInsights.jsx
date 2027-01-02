import { useCallback } from "react";
import { wholeRupees } from "../../utils/money";
import { Link } from "react-router-dom";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";
import { useAuth } from "../../context/authSessionContext";
import { Stats } from "./index";

const rupees = wholeRupees;
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
const daysText = (n) => (n < 1 ? "Under a day" : `${n.toLocaleString("en-IN", { maximumFractionDigits: 1 })} ${n === 1 ? "day" : "days"}`);

/**
 * A ranked list with a thin bar per row. One hue for magnitude; the number is always
 * written out, so the bar only helps the eye compare.
 */
function RankList({ title, rows, empty, loading }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return <section className="dash-panel dash-rank" aria-label={title}>
    <h3>{title}</h3>
    {loading ? <div className="hub-skeleton dash-rank__skeleton" role="img" aria-label="Loading" />
      : rows.length === 0 ? <p className="dash-rank__empty">{empty}</p>
      : <ol>{rows.map((row) => <li key={row.key}>
        <div className="dash-rank__line">
          <span className="dash-rank__name">{row.name}{row.tag && <span className="dash-rank__tag">{row.tag}</span>}</span>
          <span className="dash-rank__value">{row.display}</span>
        </div>
        <span className="dash-rank__bar" aria-hidden="true"><span style={{ "--share": `${Math.max(2, (row.value / max) * 100)}%` }} /></span>
        {row.note && <span className="dash-rank__note">{row.note}</span>}
      </li>)}</ol>}
  </section>;
}

/** Content › Overview insights under the trend charts, for the same period. */
export default function OrderInsights({ days }) {
  const { user } = useAuth();
  const base = user?.role === "admin" ? "/admin/orders" : "/staff/orders";
  const load = useCallback(() => hubService.getContentBreakdown(days), [days]);
  const { data, loading, error, reload } = useAsyncResource(load, { errorMessage: "Unable to load order insights." });

  if (error) return <p role="alert" className="mt-3 text-sm text-red-700">{error} <button type="button" className="underline" onClick={() => reload()}>Try again</button></p>;

  const turnaround = data?.turnaround || { completed: 0, medianDays: null };
  const clients = data?.clients || { total: 0, returning: 0 };
  const unpaid = data?.unpaid || { orders: 0, amount: 0 };
  const workload = data?.workload || { people: [], unassigned: 0 };
  const workMax = Math.max(1, workload.unassigned, ...workload.people.map((person) => person.open));

  return <div className="dash-insights">
    <Stats loading={loading} items={[
      { label: "Time to complete", value: turnaround.medianDays === null ? "—" : daysText(turnaround.medianDays),
        hint: turnaround.completed ? `Median of ${plural(turnaround.completed, "order")} completed` : `None completed in ${days} days` },
      { label: "Returning clients", value: clients.total ? `${clients.returning} of ${clients.total}` : "—",
        hint: clients.total ? "Ordered before this period too" : `No orders in ${days} days` },
      { label: "Waiting for payment", value: rupees(unpaid.amount), to: `${base}?payment=pending`,
        hint: unpaid.orders ? `${plural(unpaid.orders, "order")}, any date` : "Nothing outstanding", tone: unpaid.orders ? "warning" : undefined },
    ]} />
    <div className="dash-insight-grid">
      <RankList title="Top services" loading={loading} empty={`No orders in ${days} days.`}
        rows={(data?.topServices || []).map((row) => ({ key: row.name, name: row.name, value: row.value, display: rupees(row.value), note: plural(row.orders, "order") }))} />
      <RankList title="Top clients" loading={loading} empty={`No orders in ${days} days.`}
        rows={(data?.topClients || []).map((row) => ({ key: row.id, name: row.name, value: row.value, display: rupees(row.value), note: plural(row.orders, "order"), tag: row.returning ? "Returning" : null }))} />
      <section className="dash-panel dash-rank" aria-label="Open work by person">
        <h3>Open work by person</h3>
        {loading ? <div className="hub-skeleton dash-rank__skeleton" role="img" aria-label="Loading" />
          : workload.people.length === 0 && !workload.unassigned ? <p className="dash-rank__empty">No open orders.</p>
          : <ol>
            {workload.people.map((person) => {
              return <li key={person.id}>
                <div className="dash-rank__line">
                  <span className="dash-rank__name">{person.name}</span>
                  <span className="dash-rank__value">{plural(person.open, "open order")}</span>
                </div>
                <span className="dash-rank__bar" aria-hidden="true"><span style={{ "--share": `${Math.max(2, (person.open / workMax) * 100)}%` }} /></span>
                {person.overdue > 0 && <span className="dash-rank__note" data-tone="danger">{person.overdue} overdue</span>}
              </li>;
            })}
            {workload.unassigned > 0 && <li>
              <div className="dash-rank__line">
                <Link to={`${base}?status=open&assignee=none`} className="dash-rank__name dash-link">Not assigned</Link>
                <span className="dash-rank__value">{plural(workload.unassigned, "open order")}</span>
              </div>
              <span className="dash-rank__bar" aria-hidden="true"><span style={{ "--share": `${Math.max(2, (workload.unassigned / workMax) * 100)}%` }} /></span>
            </li>}
          </ol>}
      </section>
    </div>
  </div>;
}
