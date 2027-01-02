import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CalendarDays, UserRound } from 'lucide-react';
import { api } from '@relay/lib/api';
import { useCurrentUserState } from '@relay/lib/auth/use-current-user';
import { SignedOut } from '@relay/lib/auth/gates';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@relay/components/ui/select';
import { Avatar, PageHead, Panel } from './relay-ui';
import { SkeletonPage, SkeletonTable } from '../../../../components/dash/Skeleton';

type Person = {id:string; name:string; role:string; disabled:boolean; open:number; assigned:number; completedActions:number; actions:number};
type Event = {requestId:string; orderId:string; at:string; actorId:string; actorName?:string; action:string; note?:string; kind?:string};
type Activity = {since:string|null; people:Person[]; unassigned:number; recent:Event[]};

const RANGES = [{ id: '1', label: 'Today' }, { id: '7', label: 'Last 7 days' }, { id: '30', label: 'Last 30 days' }];
// What each recorded kind of action is called in the summary, in this order.
const KINDS: [string, string][] = [['created', 'Logged'], ['assigned', 'Assigned'], ['updated', 'Updated'], ['checked', 'Checked'], ['closed', 'Closed'], ['undo', 'Undone']];
const kindOf = (event: Event) => KINDS.some(([kind]) => kind === event.kind) ? event.kind! : 'updated';

// Days and times in India time, written the hub's way ("Thursday, 31 Dec", "10:15 am").
const ZONE = 'Asia/Kolkata';
function dayKey(iso: string) { return new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONE }); }
function dayLabel(iso: string) {
  const today = new Date().toISOString(), yesterday = new Date(Date.now() - 864e5).toISOString();
  if (dayKey(iso) === dayKey(today)) return 'Today';
  if (dayKey(iso) === dayKey(yesterday)) return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: ZONE });
}
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: ZONE });

export function TeamActivity() {
  const {user,isPending} = useCurrentUserState();
  const [range, setRange] = useState('7');
  const [member, setMember] = useState('all');
  const [data,setData] = useState<Activity | null>(null); const [error,setError] = useState(''); const [loading,setLoading] = useState(false);
  const load = useCallback(async (days: string) => { setLoading(true); setError(''); try { setData(await api<Activity>(`/api/admin/activity?days=${days}`)); } catch(e) { setError(e instanceof Error ? e.message : 'Unable to load activity.'); } finally { setLoading(false); } }, []);
  useEffect(() => { if (user?.role === 'admin') void load(range); }, [user?.role, range, load]);

  const nameOf = useCallback((event: Event) => event.actorName || data?.people.find(person => person.id === event.actorId)?.name || 'Unknown employee', [data]);
  const events = useMemo(() => (data?.recent ?? []).filter(event => member === 'all' || event.actorId === member), [data, member]);
  const days = useMemo(() => { const groups: { label: string; items: Event[] }[] = []; for (const event of events) { const label = dayLabel(event.at); const last = groups[groups.length - 1]; if (last && last.label === label) last.items.push(event); else groups.push({ label, items: [event] }); } return groups; }, [events]);
  const byKind = useMemo(() => KINDS.map(([kind, label]) => ({ kind, label, count: events.filter(event => kindOf(event) === kind).length })).filter(row => row.count > 0), [events]);
  const byMember = useMemo(() => { const counts = new Map<string, { id: string; name: string; count: number; added: number }>(); for (const event of events) { const row = counts.get(event.actorId) ?? { id: event.actorId, name: nameOf(event), count: 0, added: 0 }; row.count++; if (event.kind === 'created') row.added++; counts.set(event.actorId, row); } return [...counts.values()].sort((a, b) => b.added - a.added || b.count - a.count || a.name.localeCompare(b.name)); }, [events, nameOf]);
  const top = Math.max(1, ...byKind.map(row => row.count));
  const workload = useMemo(() => (data?.people ?? []).filter(p => p.assigned || p.open), [data]);

  if (isPending) return <div className="min-h-dvh bg-bg p-6 text-fg"><SkeletonPage label="Loading SMM Support" /></div>;
  if (!user) return <SignedOut />;
  if (user.role !== 'admin') return <Navigate to="/" replace/>;
  const capped = data?.since != null && (data?.recent.length ?? 0) >= 1000;

  return <main className="min-h-dvh bg-bg text-fg"><div className="relay-page space-y-6">
    <PageHead title="Team activity" actions={<>
      <Select value={range} onValueChange={setRange}><SelectTrigger aria-label="Period" className="h-11 w-44 gap-2 text-[15px] pointer-fine:h-11"><CalendarDays className="size-4 text-muted" /><SelectValue /></SelectTrigger><SelectContent>{RANGES.map(r => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}</SelectContent></Select>
      <Select value={member} onValueChange={setMember}><SelectTrigger aria-label="Member" className="h-11 w-52 gap-2 text-[15px] pointer-fine:h-11"><UserRound className="size-4 text-muted" /><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All members</SelectItem>{(data?.people ?? []).map(person => <SelectItem key={person.id} value={person.id}>{person.name}</SelectItem>)}</SelectContent></Select>
    </>} />
    {error && <p role="alert" className="rounded-lg border border-danger/30 p-4 text-sm text-danger">{error}</p>}
    {loading && !data && <SkeletonTable rows={5} columns={4} label="Loading activity" />}
    {data && <div className="grid gap-x-10 gap-y-8 border-t border-border pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,420px)]">
      <section aria-label="Activity" className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
        {days.length ? days.map((day, index) => <div key={day.label} className={index ? 'mt-6 border-t border-border pt-6' : ''}>
          <h2 className="font-display text-2xl font-bold tracking-[-0.02em]">{day.label}</h2>
          <ol className="relative mt-4 space-y-5 before:absolute before:left-[4px] before:top-2 before:bottom-2 before:w-px before:bg-border">
            {day.items.map((event, i) => <li key={`${event.requestId}-${event.at}-${i}`} className="relative grid grid-cols-[1.25rem_auto_minmax(0,1fr)_auto] items-start gap-x-4">
              <span aria-hidden="true" className="relative mt-4 size-[9px] rounded-full bg-subtle/70 ring-4 ring-bg" />
              <Avatar name={nameOf(event)} />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-fg">{event.action} <span className="font-normal text-muted">on</span> <Link to={`/?order=${encodeURIComponent(event.orderId)}`} className="underline underline-offset-4 hover:text-muted">#{event.orderId}</Link></p>
                <p className="mt-0.5 text-sm text-muted">{nameOf(event)}{event.note ? <> · <span className="break-words">“{event.note}”</span></> : null}</p>
              </div>
              <time dateTime={event.at} className="whitespace-nowrap pt-0.5 text-sm tabular-nums text-muted">{timeOf(event.at)}</time>
            </li>)}
          </ol>
        </div>) : <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center"><p className="text-fg">No actions recorded {range === '1' ? 'today' : `in the ${RANGES.find(r => r.id === range)?.label.toLowerCase()}`}</p><p className="mt-1 text-sm text-muted">{range === '30' ? 'Actions show here as the team logs and updates requests.' : 'Try a longer period.'}</p></div>}
        {capped && <p className="mt-6 text-xs text-muted">Showing the latest 1,000 actions in this period.</p>}
      </section>

      <aside aria-label="Summary" className="space-y-8 lg:border-l lg:border-border lg:pl-10">
        {events.length > 0 && <div><h2 className="font-display text-2xl font-bold tracking-[-0.02em]">Summary</h2><p className="mt-1 text-sm text-muted">{RANGES.find(r => r.id === range)?.label}{member !== 'all' ? `, ${data.people.find(p => p.id === member)?.name ?? ''}` : ''}: {events.length} {events.length === 1 ? 'action' : 'actions'}.</p></div>}
        {events.length > 0 && <><div>
          <h3 className="text-lg font-semibold">Activity by type</h3>
          {byKind.length ? <ul className="mt-3 space-y-3">{byKind.map(row => <li key={row.kind} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-[15px]">
            <span>{row.label}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-ok/70" style={{ width: `${(row.count / top) * 100}%` }} /></span>
            <span className="text-right tabular-nums">{row.count}</span>
          </li>)}</ul> : <p className="mt-2 text-sm text-muted">Nothing yet.</p>}
        </div>
        <div className="border-t border-border pt-6">
          <h3 className="text-lg font-semibold">Member breakdown</h3>
          {byMember.length ? <table className="relay-table mt-2 text-[15px]"><thead><tr><th className="!px-0">Member</th><th className="!px-0 text-right">Requests added</th><th className="!pr-0 text-right">All actions</th></tr></thead><tbody>{byMember.map(row => <tr key={row.id}><td className="!px-0"><button type="button" className="inline-flex items-center gap-3 text-left hover:underline" onClick={() => setMember(row.id)}><Avatar name={row.name} size="sm" />{row.name}</button></td><td className="!px-0 text-right tabular-nums">{row.added}</td><td className="!pr-0 text-right tabular-nums">{row.count}</td></tr>)}</tbody></table> : <p className="mt-2 text-sm text-muted">Nothing yet.</p>}
        </div></>}
        <div className={events.length > 0 ? 'border-t border-border pt-6' : ''}>
          <h3 className="text-lg font-semibold">Workload now</h3>
          {data.unassigned > 0 && <p className="mt-1 text-sm text-muted">{data.unassigned} open {data.unassigned === 1 ? 'request has' : 'requests have'} no active owner.</p>}
          {workload.length ? <table className="relay-table mt-2 text-[15px]"><thead><tr><th className="!px-0">Member</th><th className="!px-0 text-right">Open</th><th className="!pr-0 text-right">All assigned</th></tr></thead><tbody>{workload.map(person => <tr key={person.id}><td className="!px-0">{person.name}{person.disabled ? <span className="text-muted"> (inactive)</span> : null}</td><td className="!px-0 text-right tabular-nums">{person.open}</td><td className="!pr-0 text-right tabular-nums">{person.assigned}</td></tr>)}</tbody></table> : <p className="mt-2 text-sm text-muted">No requests are assigned to anyone yet.</p>}
        </div>
      </aside>
    </div>}
  </div></main>;
}
