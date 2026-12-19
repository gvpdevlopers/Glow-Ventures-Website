import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '@relay/lib/api';
import { useCurrentUserState } from '@relay/lib/auth/use-current-user';
import { SignedOut, UserButton } from '@relay/lib/auth/gates';
import { ThemeToggle } from './theme-toggle';
import { Button } from '@relay/components/ui/button';
import { formatClock } from '@relay/lib/time';
type Person = {id:string; name:string; role:string; disabled:boolean; open:number; assigned:number; completedActions:number; actions:number};
type Event = {requestId:string; orderId:string; at:string; actorId:string; actorName?:string; action:string; note?:string; kind?:string};
type Activity = {people:Person[]; unassigned:number; recent:Event[]};
export function TeamActivity() {
  const {user,isPending} = useCurrentUserState(); const [data,setData] = useState<Activity | null>(null); const [error,setError] = useState(''); const [loading,setLoading] = useState(false);
  async function load() { setLoading(true); setError(''); try { setData(await api<Activity>('/api/admin/activity')); } catch(e) { setError(e instanceof Error ? e.message : 'Unable to load activity.'); } finally { setLoading(false); } }
  useEffect(() => { if (user?.role === 'admin') void load(); }, [user?.role]);
  if (isPending) return <div className="grid min-h-dvh place-items-center bg-bg text-fg">Loading workspace...</div>;
  if (!user) return <SignedOut />;
  if (user.role !== 'admin') return <Navigate to="/" replace/>;
  return <main className="min-h-dvh bg-bg text-fg"><header className="sticky top-0 z-20 border-b border-border bg-bg/90 backdrop-blur"><div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3"><Link to="/" className="mr-auto text-lg font-medium">Relay Desk</Link><ThemeToggle/><UserButton/></div></header><div className="mx-auto max-w-[1400px] space-y-6 px-4 py-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="mt-2 text-3xl font-medium">Team activity</h1></div><Button variant="outline" disabled={loading} onClick={() => void load()}>Refresh</Button></div>
    {error && <p role="alert" className="rounded-lg border border-danger/30 p-4 text-sm text-danger">{error}</p>}{loading && !data && <p className="text-sm text-muted">Loading activity...</p>}
    {data && <><section className="overflow-x-auto rounded-xl border border-border bg-surface" aria-label="Employee workload"><div className="border-b border-border p-5"><h2 className="font-medium">Employee workload</h2><p className="mt-1 text-xs text-muted">Open requests without an active owner: {data.unassigned}</p></div><table className="w-full min-w-[650px] text-left text-sm"><thead className="text-muted"><tr><th className="p-4">Employee</th><th className="p-4">Open assigned</th><th className="p-4">All assigned</th><th className="p-4">Close actions</th><th className="p-4">All recorded actions</th></tr></thead><tbody>{data.people.map(person => <tr key={person.id} className="border-t border-border"><td className="p-4"><p className="font-medium">{person.name}</p><p className="text-xs text-muted">{person.role}{person.disabled ? ' - inactive' : ''}</p></td><td className="p-4">{person.open}</td><td className="p-4">{person.assigned}</td><td className="p-4">{person.completedActions}</td><td className="p-4">{person.actions}</td></tr>)}</tbody></table><p className="border-t border-border p-4 text-xs text-muted">Action counts include recorded actions and reversals; close actions are events, not a count of unique closed requests. Older activity without a recorded employee is not attributed.</p></section>
    <section className="rounded-xl border border-border bg-surface" aria-label="Recent activity"><div className="border-b border-border p-5"><h2 className="font-medium">Recent activity</h2><p className="mt-1 text-xs text-muted">Latest 100 recorded actions</p></div>{data.recent.length ? <ol className="divide-y divide-border">{data.recent.map((event,index)=><li key={`${event.requestId}-${event.at}-${index}`} className="flex flex-wrap items-start justify-between gap-2 p-5 text-sm"><div><p className="font-medium">{event.action} <span className="font-normal text-muted">on order {event.orderId}</span></p><p className="mt-1 text-muted">{event.actorName || data.people.find(person => person.id === event.actorId)?.name || 'Unknown employee'}{event.note ? ` - ${event.note}` : ''}</p></div><time className="text-xs text-muted">{formatClock(event.at)}</time></li>)}</ol> : <p className="p-5 text-sm text-muted">No employee activity recorded yet.</p>}</section></>}
  </div></main>;
}
