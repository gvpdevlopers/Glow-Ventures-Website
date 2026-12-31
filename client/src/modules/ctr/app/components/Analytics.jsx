// The top of each CTR analytics screen (Dec 2026 design): the period, its three figures against the
// period before, the daily done rate, and each team member's done rate. The day-by-day results and
// verification stay below it on the screen.
import { useState } from "react";
import { Download } from "lucide-react";
import StatusSelect from "./StatusSelect";
import { Notice } from "./ui";
import { BarList, Card, Kpis, SubTabs, TrendChart } from "./v2";
import { formatRate } from "../utils/screens";
import { PLATFORM_NAMES } from "../utils/format";
import { RANGES, answered, countChange, doneRate, exportSummary, kpiHints, rateChange, shortDay, useCtrSummary } from "../utils/analytics";
import { SkeletonChart, SkeletonText } from "../../../../components/dash/Skeleton";

export default function PlatformAnalytics({ platform, description, actions, unit = "checks" }) {
  const [days, setDays] = useState("30");
  const { data, loading, error, reload } = useCtrSummary(days);
  const name = PLATFORM_NAMES[platform];
  const block = data?.platforms[platform];
  const hints = kpiHints(block?.totals, block?.previous, days);
  const range = RANGES.find(([value]) => value === days)?.[1].toLowerCase();
  const people = (block?.people || []).filter((person) => answered(person) > 0)
    .map((person) => ({ ...person, rate: doneRate(person) }))
    .sort((a, b) => b.rate - a.rate || answered(b) - answered(a)).slice(0, 8);

  return <>
    <SubTabs group="analytics" label="Analytics pages" />
    <div className="v2-head">
      <p className="v2-head__line">{description}</p>
      <div className="v2-head__actions">
        {actions}
        <StatusSelect aria-label="Period" value={days} onChange={(event) => setDays(event.target.value)}>{RANGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</StatusSelect>
        <button type="button" className="v2-btn" disabled={!data} onClick={() => exportSummary(data, [platform], `${platform}_ctr_${block.from}_${data.today}.csv`)}><Download size={16} aria-hidden="true" /> Export</button>
      </div>
    </div>
    {error && <Notice onRetry={reload}>{error}</Notice>}
    <Kpis label={`${name} checks in the ${range}`} loading={loading && !data} items={[
      { label: unit === "profiles" ? "Profile checks" : "Checks", value: block?.totals.total.toLocaleString("en-IN"), change: block && countChange(block.totals.total, block.previous.total, days), hint: hints.checks },
      { label: "Done", value: block?.totals.done.toLocaleString("en-IN"), change: block && countChange(block.totals.done, block.previous.done, days), hint: hints.done },
      { label: "Done rate", value: block ? formatRate(doneRate(block.totals)) : "—", change: block && rateChange(doneRate(block.totals), doneRate(block.previous), days, answered(block.previous)), hint: hints.rate },
    ]} />
    <div className="v2-split">
      <Card title="Done rate trend">
        {block ? <TrendChart title={`${name} daily done rate, ${range}, with the period before`}
          labels={block.daily.map((row) => shortDay(row.date))}
          series={[
            { name: `This period (${range})`, tone: "ink", values: block.daily.map(doneRate) },
            ...(block.previousDaily ? [{ name: `Previous ${days} days`, tone: "grey", dashed: true, values: block.previousDaily.map(doneRate) }] : []),
          ]} /> : (loading ? <SkeletonChart height={200} label="Loading figures" /> : <p className="v2-empty">No figures to show.</p>)}
      </Card>
      <Card title="By team member">
        <p className="v2-card__note">Done rate of each person's marks in this period.</p>
        {block ? <BarList label={`${name} done rate by team member`} emptyText="No verified marks in this period yet."
          items={people.map((person) => ({ label: person.name, value: person.rate, text: formatRate(person.rate), note: `${answered(person)} ${answered(person) === 1 ? "check" : "checks"}` }))} />
          : (loading ? <SkeletonText lines={4} label="Loading team members" /> : <p className="v2-empty">—</p>)}
      </Card>
    </div>
  </>;
}
