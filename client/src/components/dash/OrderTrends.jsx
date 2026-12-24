import { useCallback, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";
import { Segmented, SectionHeader, Stats } from "./index";
import OrderInsights from "./OrderInsights";
import "./order-trends.css";

const PERIODS = [{ value: 7, label: "7 days" }, { value: 30, label: "30 days" }, { value: 90, label: "90 days" }];
const INK = "var(--color-slate-700)";
const rupees = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const compactRupees = (n) => (n >= 100000 ? `₹${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `₹${Math.round(n / 1000)}k` : `₹${n}`);
const dayLabel = (date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const dayFull = (date) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

// "+12% vs previous 30 days": the change from the period before, with a tone.
function change(current, previous, days, { lowerIsBetter = false } = {}) {
  if (!previous) return { hint: current ? `None in the previous ${days} days` : "No change" };
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { hint: `Same as previous ${days} days` };
  const good = lowerIsBetter ? pct < 0 : pct > 0;
  return { hint: `${pct > 0 ? "+" : ""}${pct}% vs previous ${days} days`, tone: good ? "success" : "danger" };
}

function ChartTooltip({ active, payload, format }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return <div className="dash-trend__tooltip">
    <span>{dayFull(point.date)}</span>
    <b>{format(payload[0].value)}</b>
  </div>;
}

/** One chart panel with a chart/table switch, so the numbers are never colour- or shape-only. */
function TrendPanel({ title, total, data, dataKey, format, kind, loading }) {
  const [view, setView] = useState("chart");
  const tick = { fontSize: 11, fill: "var(--color-text-subtle)" };
  const interval = data.length > 31 ? 13 : data.length > 7 ? 4 : 0;
  return <section className="dash-panel dash-trend" aria-label={title}>
    <div className="dash-trend__head">
      <div>
        <h3>{title}</h3>
        <p>{loading ? "—" : total}</p>
      </div>
      <Segmented label={`${title} view`} value={view} onChange={setView} options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
    </div>
    {loading ? <div className="dash-trend__plot hub-skeleton" role="img" aria-label="Loading chart" />
      : view === "table" ? <div className="dash-trend__table" tabIndex={0} role="region" aria-label={`${title} by day`}>
        <table className="dash-table">
          <thead><tr><th>Day</th><th className="text-right">{title}</th></tr></thead>
          <tbody>{[...data].reverse().map((row) => <tr key={row.date}><td>{dayFull(row.date)}</td><td className="text-right tabular-nums">{format(row[dataKey])}</td></tr>)}</tbody>
        </table>
      </div>
      : <div className="dash-trend__plot">
        <ResponsiveContainer width="100%" height="100%">
          {kind === "area"
            ? <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="dash-trend-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={INK} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={INK} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--color-border-soft)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={dayLabel} interval={interval} axisLine={false} tickLine={false} tickMargin={8} tick={tick} />
              <YAxis allowDecimals={false} width={32} axisLine={false} tickLine={false} tick={tick} />
              <Tooltip content={<ChartTooltip format={format} />} cursor={{ stroke: "var(--color-border-strong)", strokeWidth: 1 }} />
              <Area type="monotone" dataKey={dataKey} stroke={INK} strokeWidth={2} fill="url(#dash-trend-fill)"
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-surface)", fill: INK }} isAnimationActive animationDuration={500} />
            </AreaChart>
            : <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap={2}>
              <CartesianGrid stroke="var(--color-border-soft)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={dayLabel} interval={interval} axisLine={false} tickLine={false} tickMargin={8} tick={tick} />
              <YAxis tickFormatter={compactRupees} width={44} axisLine={false} tickLine={false} tick={tick} />
              <Tooltip content={<ChartTooltip format={format} />} cursor={{ fill: "var(--color-surface-hover)" }} />
              <Bar dataKey={dataKey} fill={INK} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive animationDuration={500} />
            </BarChart>}
        </ResponsiveContainer>
      </div>}
  </section>;
}

/** Content › Overview trends: a period switch, totals against the period before, and two charts. */
export default function OrderTrends() {
  const [days, setDays] = useState(30);
  const load = useCallback(() => hubService.getContentInsights(days), [days]);
  const { data, loading, error, reload } = useAsyncResource(load, { errorMessage: "Unable to load order trends." });
  const totals = data?.totals || { orders: 0, value: 0, collected: 0 };
  const previous = data?.previous || { orders: 0, value: 0, collected: 0 };
  const series = data?.series || [];
  const average = totals.orders ? totals.value / totals.orders : 0;
  const previousAverage = previous.orders ? previous.value / previous.orders : 0;
  const tile = (label, value, prev, display) => {
    const { hint, tone } = change(value, prev, days);
    return { label, value: display, hint, tone };
  };

  return <section aria-label="Order trends" className="dash-trends">
    <SectionHeader title="Trends" actions={<Segmented label="Period" value={days} onChange={setDays} options={PERIODS} />} />
    {error ? <p role="alert" className="text-sm text-red-700">{error} <button type="button" className="underline" onClick={() => reload()}>Try again</button></p>
      : <>
        <Stats loading={loading} items={[
          tile("Orders", totals.orders, previous.orders, totals.orders),
          tile("Order value", totals.value, previous.value, rupees(totals.value)),
          tile("Collected", totals.collected, previous.collected, rupees(totals.collected)),
          tile("Average order", average, previousAverage, rupees(average)),
        ]} />
        <div className="dash-trend-grid">
          <TrendPanel title="Orders" kind="area" dataKey="orders" data={series} loading={loading}
            total={`${totals.orders.toLocaleString("en-IN")} in ${days} days`} format={(n) => `${n} ${n === 1 ? "order" : "orders"}`} />
          <TrendPanel title="Order value" kind="bar" dataKey="value" data={series} loading={loading}
            total={`${rupees(totals.value)} in ${days} days`} format={rupees} />
        </div>
        <OrderInsights days={days} />
      </>}
  </section>;
}
