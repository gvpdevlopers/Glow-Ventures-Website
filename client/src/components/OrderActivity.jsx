import { useCallback, useEffect, useState } from "react";
import { Archive, CircleDot, ClipboardCheck, IndianRupee, Link2, ListChecks, ShoppingBag, StickyNote, UserRound } from "lucide-react";
import adminOrderService from "../services/adminOrderService";
import useAsyncResource from "../hooks/useAsyncResource";
import { SkeletonText } from "./dash/Skeleton";

// The order's history in one list, newest first: who changed what, and when.
// `version` changes after a save on the page, which reloads the list quietly.

const ICONS = { created: ShoppingBag, status: CircleDot, payment: IndianRupee, delivery: Link2, notes: StickyNote, team: UserRound, archive: Archive, deliverable: ListChecks, review: ClipboardCheck };
const SHOWN = 8;

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const fullDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function when(iso, now = Date.now()) {
  const date = new Date(iso);
  const seconds = Math.round((date.getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return "just now";
  if (abs < 3600) return relative.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), "hour");
  if (abs < 7 * 86400) return relative.format(Math.round(seconds / 86400), "day");
  return shortDate.format(date);
}

export default function OrderActivity({ orderId, staffMode = false, version = 0 }) {
  const load = useCallback(async () => (await adminOrderService.getOrderActivity(orderId, staffMode)).events || [], [orderId, staffMode]);
  const { data: events, loading, error, reload } = useAsyncResource(load, { initialData: [], errorMessage: "Unable to load the activity." });
  const [showAll, setShowAll] = useState(false);
  useEffect(() => { if (version) reload(true); }, [version, reload]);
  const visible = showAll ? events : events.slice(0, SHOWN);

  return <section className="dash-section" aria-labelledby="order-activity-title">
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 id="order-activity-title" className="text-base font-semibold text-zinc-900">Activity</h2>
      {!loading && !error && events.length > 0 && <span className="text-xs text-zinc-500">{events.length} {events.length === 1 ? "event" : "events"}</span>}
    </div>
    {loading ? <SkeletonText lines={3} label="Loading activity" />
      : error ? <p className="text-sm text-red-700" role="alert">{error} <button type="button" className="underline underline-offset-4" onClick={() => reload()}>Try again</button></p>
      : !events.length ? <p className="text-sm text-zinc-500">Nothing has happened on this order yet.</p>
      : <>
        <ol className="dash-timeline">
          {visible.map((event, index) => {
            const Icon = ICONS[event.kind] || CircleDot;
            return <li key={`${event.at}-${index}`} data-kind={event.kind}>
              <span className="dash-timeline__icon" aria-hidden="true"><Icon size={13} /></span>
              <div className="min-w-0">
                <p className="dash-timeline__title">{event.title}</p>
                {event.detail && <p className="dash-timeline__detail">{event.detail}</p>}
                <p className="dash-timeline__meta">
                  {event.actorName && <>{event.actorName}<span aria-hidden="true"> · </span></>}
                  <time dateTime={event.at} title={fullDate.format(new Date(event.at))}>{when(event.at)}</time>
                </p>
              </div>
            </li>;
          })}
        </ol>
        {events.length > SHOWN && <button type="button" className="dashboard-action dashboard-action--secondary dashboard-action--compact mt-4" aria-expanded={showAll} onClick={() => setShowAll((current) => !current)}>
          {showAll ? "Show fewer" : `Show all ${events.length}`}
        </button>}
      </>}
  </section>;
}
