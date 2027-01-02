import { useCallback, useState } from "react";
import useAsyncResource from "../../hooks/useAsyncResource";
import { EmptyState, LoadProblem, PageHeader, Panel, Section, Segmented, SkeletonRows, Stats } from "../../components/dash";
import etfService from "./etfService";

/** 95 -> "1 h 35 min"; null -> "—". */
const duration = (minutes) => {
  if (minutes === null || minutes === undefined) return "—";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
  return `${Math.round(hours / 24)} days`;
};
const share = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");

// How fast client emails get answered, for the last 7, 30 or 90 days. A reply is timed from
// the client's first unanswered message to our next message in that conversation.
export default function Reports() {
  const [days, setDays] = useState(7);
  const load = useCallback(() => etfService.report(days), [days]);
  const page = useAsyncResource(load, { errorMessage: "Couldn't load the report." });
  const report = page.data;
  const totals = report?.totals;
  const target = report?.settings?.replyHours ?? 24;

  return <div className="etf-reports">
    <PageHeader title="Reports" actions={<Segmented label="Period" value={days} onChange={setDays}
      options={[{ value: 7, label: "7 days" }, { value: 30, label: "30 days" }, { value: 90, label: "90 days" }]} />} />
    {page.error && !report ? <LoadProblem title="Couldn't load the report" reason={page.error} onRetry={page.reload} /> : <>
      <Stats loading={!report} items={[
        { label: "Client emails", value: totals?.received ?? 0, hint: "Started waiting for a reply" },
        { label: "Replied", value: totals?.replied ?? 0, hint: totals ? `${totals.done} marked done without a reply` : "" },
        { label: "Typical reply time", value: duration(totals?.medianMinutes), hint: "Half were faster than this" },
        { label: `Within ${target} h`, value: share(totals?.onTime || 0, totals?.replied || 0), hint: totals ? `${totals.onTime} of ${totals.replied} replies` : "", tone: totals && totals.replied && totals.onTime / totals.replied < 0.8 ? "warning" : undefined },
        { label: "Waiting now", value: totals?.waiting ?? 0, hint: totals ? `${totals.overdue} over ${target} h, ${totals.followUp} to follow up` : "", to: "/m/etf", tone: totals?.overdue ? "warning" : undefined },
      ]} />
      <Section title="By mailbox">
        <Panel className="overflow-x-auto">
          {!report ? <SkeletonRows rows={4} label="Loading" /> : !report.byMailbox.length ? <EmptyState title="No client emails in this period" /> :
            <table className="dash-table">
              <thead><tr><th>Mailbox</th><th className="text-right">Client emails</th><th className="text-right">Replied</th><th className="text-right">Typical reply</th><th className="text-right">Within {target} h</th><th className="text-right">Waiting now</th></tr></thead>
              <tbody>{report.byMailbox.map((row) => <tr key={row.mailbox}>
                <td className="etf-email">{row.mailbox}</td><td className="text-right">{row.received}</td><td className="text-right">{row.replied}</td>
                <td className="text-right">{duration(row.medianMinutes)}</td><td className="text-right">{share(row.onTime, row.replied)}</td><td className="text-right">{row.waiting}</td>
              </tr>)}</tbody>
            </table>}
        </Panel>
      </Section>
      <Section title="By person" note="Replies sent straight from Gmail count under In Gmail.">
        <Panel className="overflow-x-auto">
          {!report ? <SkeletonRows rows={3} label="Loading" /> : !report.byPerson.length ? <EmptyState title="No replies in this period" /> :
            <table className="dash-table">
              <thead><tr><th>Person</th><th className="text-right">Replied</th><th className="text-right">Marked done</th><th className="text-right">Typical reply</th><th className="text-right">Within {target} h</th></tr></thead>
              <tbody>{report.byPerson.map((row) => <tr key={row.name}>
                <td className="etf-email">{row.name}</td><td className="text-right">{row.replied}</td><td className="text-right">{row.done}</td>
                <td className="text-right">{duration(row.medianMinutes)}</td><td className="text-right">{share(row.onTime, row.replied)}</td>
              </tr>)}</tbody>
            </table>}
        </Panel>
      </Section>
    </>}
  </div>;
}
