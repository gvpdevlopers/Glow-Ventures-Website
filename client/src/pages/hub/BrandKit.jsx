import { useState } from "react";
import { HeroFigure, InkBand, ModuleMark, PageHeader, Panel, SegmentBar, Segmented, StatusDot } from "../../components/dash";
import { formatCompactRupees } from "../../utils/money";

// Development only (not routed in a build): every Ink and tint building block on one page,
// so a change to the brand layer can be checked by eye in light and dark.

const MODULES = [["content", "Content"], ["ranking", "Ranking"], ["ctr", "CTR Monitor"], ["relay", "Relay Desk"], ["cashbook", "Cash Book"], ["hr", "HR"], ["tasks", "Team Tasks"]];
const WORK = [["content", true], ["content", true], ["content", false], ["content", false], ["hr", true], ["hr", false], ["ctr", false], ["tasks", true]];
const SERIES = {
  7: { value: 105000, before: 92000, now: [12, 18, 15, 26, 22, 30, 34], prev: [10, 13, 15, 14, 18, 17, 20] },
  30: { value: 465000, before: 410000, now: [8, 12, 11, 18, 16, 22, 20, 27, 26, 32, 35], prev: [6, 7, 11, 10, 14, 13, 17, 16, 20, 21, 24] },
};

export default function BrandKit() {
  const [range, setRange] = useState("30");
  const data = SERIES[range];
  const done = WORK.filter(([, isDone]) => isDone).length;
  return <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
    <PageHeader title="Brand kit" description="Development only. The Ink and tint building blocks, with sample figures." />

    <InkBand className="rounded-[var(--radius-panel)] px-6 py-8 sm:px-10">
      <p className="text-sm" style={{ color: "var(--hub-on-ink-muted)" }}>Sunday, 27 December · office open till 19:30</p>
      <h2 className="hub-display-1 mt-3 max-w-[16ch]">Good morning. <span style={{ color: "var(--hub-on-ink-muted)" }}>8 things need you.</span></h2>
      <div className="mt-8"><SegmentBar label={`${done} of ${WORK.length} cleared today`} segments={WORK.map(([module, isDone], key) => ({ key, module, done: isDone }))} /></div>
      <p className="hub-num mt-2 text-sm" style={{ color: "var(--hub-on-ink-muted)" }}>{done} of {WORK.length} cleared today</p>
    </InkBand>

    <div className="mt-8 grid gap-6 lg:grid-cols-2">
      <Panel className="p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="hub-title">Money in</h2>
          <Segmented label="Period" value={range} onChange={setRange} options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }]} />
        </div>
        <div className="mt-6"><HeroFigure label="Order value" value={formatCompactRupees(data.value)} now={data.value} before={data.before}
          beforeLabel={`the ${range} days before`} series={data.now} previousSeries={data.prev} chartLabel="Order value rose over the period, above the period before" /></div>
      </Panel>

      <Panel className="p-6">
        <h2 className="hub-title">Modules and status</h2>
        <ul className="mt-4 divide-y divide-[var(--color-border-soft)]">
          {MODULES.map(([key, name]) => <li key={key} className="flex items-center gap-3 py-2.5 text-sm font-medium"><ModuleMark module={key} />{name}</li>)}
        </ul>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
          <StatusDot tone="active">In progress</StatusDot><StatusDot tone="good">Completed</StatusDot><StatusDot tone="warning">Payment due</StatusDot>
          <StatusDot tone="danger">Overdue</StatusDot><StatusDot tone="info">Processing</StatusDot><StatusDot>On hold</StatusDot>
        </div>
      </Panel>
    </div>

    <Panel className="mt-6 p-6">
      <h2 className="hub-title">Type and figures</h2>
      <div className="mt-5 grid gap-5">
        <div className="hub-display-2">Display 2 · Orders and money</div>
        <div className="hub-figure-l">{formatCompactRupees(4650000)} · {formatCompactRupees(124000000)}</div>
        <div className="hub-figure-m">₹1,20,000 collected</div>
        <div className="hub-figure-s">{formatCompactRupees(85000)} still to come in</div>
        <p className="max-w-[62ch] text-[15px] leading-6 text-[var(--color-text-body)]">Body text stays Inter at 15 px: the oldest order is an SEO audit, waiting 25 days. Figures line up in columns: 1,234 · 9,870.</p>
      </div>
    </Panel>
  </div>;
}
