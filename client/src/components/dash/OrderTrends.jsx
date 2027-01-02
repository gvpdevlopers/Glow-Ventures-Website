import { useCallback, useState } from "react";
import { wholeRupees } from "../../utils/money";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";
import { Segmented, SectionHeader, Stats } from "./index";
import OrderInsights from "./OrderInsights";
import "./order-trends.css";

const PERIODS = [{ value: 7, label: "7 days" }, { value: 30, label: "30 days" }, { value: 90, label: "90 days" }];
// The ink of the text: near black on light pages, near white on dark ones.
const INK = "var(--color-text-primary)";
const BEFORE = "var(--color-text-subtle)";
const rupees = wholeRupees;
const compactRupees = (n) => (n >= 100000 ? `₹${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `₹${Math.round(n / 1000)}k` : `₹${n}`);
const dayLabel = (date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const dayFull = (date) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

// "+12% vs previous 30 days": the change from the period before, with a tone. With nothing to compare, no hint.
function change(current, previous, days, { lowerIsBetter = false } = {}) {
  if (!previous) return {};
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { hint: `Same as previous ${days} days` };
  const good = lowerIsBetter ? pct < 0 : pct > 0;
  return { hint: `${pct > 0 ? "+" : ""}${pct}% vs previous ${days} days`, tone: good ? "success" : "danger" };
}

function ChartTooltip({ active, payload, format, dataKey }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  const before = point.before?.[dataKey];
  return <div className="dash-trend__tooltip">
    <span>{dayFull(point.date)}</span>
    <b>{format(point[dataKey])}</b>
    {Number.isFinite(before) && <span>{format(before)} on {dayFull(point.before.date)}</span>}
  </div>;
}

const MIN_CHART_DAYS = 5;

/** A chart earns its space only when it has a shape: enough days with orders, and not the same value every day. */
function hasShape(data, dataKey) {
  const active = data.filter((row) => row[dataKey] > 0);
  return active.length >= MIN_CHART_DAYS && new Set(data.map((row) => row[dataKey])).size > 1;
}

/** One chart panel with a chart/table switch, so the numbers are never colour- or shape-only. */
function TrendPanel({ title, measure, data, dataKey, format, kind, loading, compare }) {
  const [view, setView] = useState("chart");
  // The period total is already in the Trends figures above, so the panel names its best day instead.
  const peak = data.reduce((best, row) => (row[dataKey] > (best?.[dataKey] || 0) ? row : best), null);
  const note = peak ? `Highest: ${format(peak[dataKey])} on ${dayFull(peak.date)}` : "Nothing in this period";
  const tick = { fontSize: 11, fill: "var(--color-text-subtle)" };
  const interval = data.length > 31 ? 13 : data.length > 7 ? 4 : 0;
  return <section className="dash-panel dash-trend" aria-label={title}>
    <div className="dash-trend__head">
      <div>
        <h3>{title}</h3>
        <p>{loading ? "—" : note}</p>
      </div>
      <Segmented label={`${title} view`} value={view} onChange={setView} options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
    </div>
    {loading ? <div className="dash-trend__plot hub-skeleton" role="img" aria-label="Loading chart" />
      : view === "table" ? <div className="dash-trend__table" tabIndex={0} role="region" aria-label={title}>
        <table className="dash-table">
          <thead><tr><th>Day</th><th className="text-right">{measure}</th></tr></thead>
          <tbody>{[...data].reverse().map((row) => <tr key={row.date}><td>{dayFull(row.date)}</td><td className="text-right tabular-nums">{format(row[dataKey])}</td></tr>)}</tbody>
        </table>
      </div>
      : <div className="dash-trend__plot">
        <ResponsiveContainer width="100%" height="100%">
          {kind === "area"
            ? <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--color-border-soft)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={dayLabel} interval={interval} axisLine={false} tickLine={false} tickMargin={8} tick={tick} />
              <YAxis allowDecimals={false} width={32} axisLine={false} tickLine={false} tick={tick} />
              <Tooltip content={<ChartTooltip format={format} dataKey={dataKey} />} cursor={{ stroke: "var(--color-border-strong)", strokeWidth: 1 }} />
              {compare && <Line type="linear" dataKey={(row) => row.before?.[dataKey]} name="Period before" stroke={BEFORE} strokeWidth={1.5} strokeDasharray="3 4"
                dot={false} activeDot={false} isAnimationActive={false} />}
              <Line type="linear" dataKey={dataKey} name="This period" stroke={INK} strokeWidth={2} dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-surface)", fill: INK }} isAnimationActive={false} />
            </LineChart>
            : <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap={2}>
              <CartesianGrid stroke="var(--color-border-soft)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={dayLabel} interval={interval} axisLine={false} tickLine={false} tickMargin={8} tick={tick} />
              <YAxis tickFormatter={compactRupees} width={44} axisLine={false} tickLine={false} tick={tick} />
              <Tooltip content={<ChartTooltip format={format} dataKey={dataKey} />} cursor={{ fill: "var(--color-surface-hover)" }} />
              <Bar dataKey={dataKey} fill={INK} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            </BarChart>}
        </ResponsiveContainer>
      </div>}
    {!loading && view === "chart" && compare && <div className="hub-spark-legend" aria-hidden="true"><span>— This period</span><span>- - Period before</span></div>}
  </section>;
}

// Said in words when the charts would have no shape.
function quietLine(series, totals, days) {
  const active = series.filter((row) => row.orders > 0).length;
  if (!totals.orders) return `No orders in the last ${days} days.`;
  if (active >= MIN_CHART_DAYS) return `About ${Math.round(totals.orders / active)} ${Math.round(totals.orders / active) === 1 ? "order" : "orders"} a day on ${active} of the last ${days} days.`;
  return `Orders came in on ${active} ${active === 1 ? "day" : "days"} in the last ${days} days, too few for a chart.`;
}

/** Content › Overview trends: a period switch, totals against the period before, and two charts. */
export default function OrderTrends() {
  const [days, setDays] = useState(30);
  const load = useCallback(() => hubService.getContentInsights(days), [days]);
  const { data, loading, error, reload } = useAsyncResource(load, { errorMessage: "Unable to load order trends." });
  const totals = data?.totals || { orders: 0, value: 0, collected: 0 };
  const previous = data?.previous || { orders: 0, value: 0, collected: 0 };
  // Each day carries the same day of the period before, for the comparison line and the tooltip.
  const series = (data?.series || []).map((row, index) => ({ ...row, before: data?.previousSeries?.[index] }));
  const compare = Boolean(data?.previousSeries?.some((row) => row.orders > 0));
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
        {(() => {
          const panels = [
            { key: "orders", title: "Orders per day", measure: "Orders", kind: "area", format: (n) => `${n} ${n === 1 ? "order" : "orders"}` },
            { key: "value", title: "Order value per day", measure: "Order value", kind: "bar", format: rupees },
          ].filter((panel) => loading || hasShape(series, panel.key));
          if (!panels.length) return <p className="dash-trend-quiet">{quietLine(series, totals, days)}</p>;
          return <div className={`dash-trend-grid${panels.length === 1 ? " dash-trend-grid--one" : ""}`}>
            {panels.map((panel) => <TrendPanel key={panel.key} title={panel.title} measure={panel.measure} kind={panel.kind}
              dataKey={panel.key} data={series} loading={loading} format={panel.format} compare={compare && panel.kind === "area"} />)}
          </div>;
        })()}
        <OrderInsights days={days} />
      </>}
  </section>;
}
