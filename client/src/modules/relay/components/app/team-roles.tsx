import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Check, Minus, Plus, Search } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@relay/components/ui/select';
import { Button } from '@relay/components/ui/button';
import { Input } from '@relay/components/ui/input';
import { api } from '@relay/lib/api';
import { SignedOut } from '@relay/lib/auth/gates';
import { useCurrentUserState } from '@relay/lib/auth/use-current-user';
import { Avatar, PageHead, Pill } from './relay-ui';

// Who has Relay Desk, at which level, and whether edit-level people act as
// Team or Senior. People, passwords and levels are managed in Glow Hub.
type Person = { id: string; name: string; email: string; level: 'view' | 'edit' | 'manage'; role: 'admin' | 'senior' | 'team' | 'viewer' };
const levelText = { manage: 'Admin', edit: 'Works requests', view: 'View only' };
const actsAs = (person: Person) => person.level === 'manage' ? 'Senior' : person.level === 'view' ? 'Viewer' : person.role === 'senior' ? 'Senior' : 'Team';
// What each Glow Hub level allows in Relay Desk.
const PERMISSIONS: { label: string; levels: Person['level'][] }[] = [
  { label: 'View requests', levels: ['view', 'edit', 'manage'] },
  { label: 'Log and update requests', levels: ['edit', 'manage'] },
  { label: 'Manage services', levels: ['manage'] },
  { label: 'See team activity and set roles', levels: ['manage'] },
];

export function TeamRoles() {
  const { user, isPending } = useCurrentUserState();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [access, setAccess] = useState('all');
  const [chosen, setChosen] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  async function load() {
    setError('');
    try { setPeople((await api<{ people: Person[] }>('/api/team')).people); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load the team.'); }
  }
  useEffect(() => { if (user?.role === 'admin') void load(); }, [user?.role]);
  const list = useMemo(() => { const query = search.trim().toLowerCase(); return (people ?? []).filter((p) => (access === 'all' || p.level === access) && (!query || `${p.name} ${p.email}`.toLowerCase().includes(query))); }, [people, search, access]);
  if (isPending) return <div className="grid min-h-dvh place-items-center bg-bg text-fg">Loading workspace...</div>;
  if (!user) return <SignedOut />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;

  const person = list.find((p) => p.id === chosen) ?? list[0] ?? null;
  const role = person ? (draft ?? person.role) : null;
  const choose = (id: string) => { setChosen(id); setDraft(null); };
  async function save() {
    if (!person || !draft || draft === person.role) return;
    setBusy(true);
    try {
      await api(`/api/team/${person.id}`, { method: 'PATCH', body: JSON.stringify({ role: draft }) });
      setPeople((items) => items?.map((item) => item.id === person.id ? { ...item, role: draft as Person['role'] } : item) ?? null);
      setDraft(null);
      toast.success(`${person.name} now acts as ${draft === 'senior' ? 'Senior' : 'Team'}.`);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to change the role.'); }
    finally { setBusy(false); }
  }

  return <main className="min-h-dvh bg-bg text-fg">
    <div className="relay-page space-y-6">
      <PageHead title="Team roles" line="Who works requests, and whether they act as Team or Senior." actions={<Button asChild className="h-11 px-4 text-[15px] pointer-fine:h-11"><a href="/admin/users/new" target="_top"><Plus /> Add member</a></Button>} />
      {error && <p role="alert" className="rounded-lg border border-danger/30 p-4 text-sm text-danger">{error}</p>}
      {!people && !error && <p className="text-sm text-muted">Loading the team...</p>}
      {people && <section aria-label="Team roles" className="overflow-hidden rounded-xl border border-border bg-surface lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-3 p-4">
            <div className="relative min-w-0 flex-1 sm:max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" /><Input aria-label="Search members" placeholder="Search members" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            <Select value={access} onValueChange={setAccess}><SelectTrigger aria-label="Access" className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All access</SelectItem><SelectItem value="manage">Admin</SelectItem><SelectItem value="edit">Works requests</SelectItem><SelectItem value="view">View only</SelectItem></SelectContent></Select>
          </div>
          {list.length ? <div className="overflow-x-auto border-t border-border"><table className="relay-table min-w-[560px]">
            <thead><tr><th>Member</th><th>Access</th><th>Acts as</th><th>Status</th></tr></thead>
            <tbody>{list.map((p) => <tr key={p.id} data-row aria-selected={person?.id === p.id} onClick={() => choose(p.id)}>
              <td><button type="button" className="flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={(e) => { e.stopPropagation(); choose(p.id); }}><Avatar name={p.name} /><span className="min-w-0"><span className="block font-semibold text-fg">{p.name}{p.id === user.id ? ' (You)' : ''}</span><span className="block truncate text-sm text-muted">{p.email}</span></span></button></td>
              <td>{levelText[p.level]}</td>
              <td>{actsAs(p)}</td>
              <td><Pill tone="ok" dot>Active</Pill></td>
            </tr>)}</tbody>
          </table></div> : <p className="border-t border-border p-5 text-sm text-muted">No one matches.</p>}
        </div>
        {person && <aside aria-label={`${person.name}'s role`} className="flex flex-col gap-6 border-t border-border p-6 lg:border-l lg:border-t-0">
          <div className="flex items-center gap-4"><Avatar name={person.name} size="lg" /><div className="min-w-0"><h2 className="font-display text-2xl font-bold tracking-[-0.02em]">{person.name}</h2><p className="truncate text-muted">{person.email}</p></div></div>
          <div className="space-y-2">
            <p className="text-sm font-semibold">Acts as</p>
            {person.level === 'edit'
              ? <Select value={role ?? 'team'} disabled={busy} onValueChange={setDraft}><SelectTrigger aria-label={`Role for ${person.name}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="team">Team</SelectItem><SelectItem value="senior">Senior</SelectItem></SelectContent></Select>
              : <p className="rounded-lg border border-border px-3.5 py-2.5 text-muted">{actsAs(person)}</p>}
            <p className="text-sm text-muted">{person.level === 'edit' ? 'Senior is who Team hands pending requests to.' : person.level === 'manage' ? 'Admins always act as Senior.' : 'Give edit access in Glow Hub to let them work requests.'}</p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold">Access in Glow Hub</p>
            <p className="rounded-lg border border-border px-3.5 py-2.5">{levelText[person.level]}</p>
          </div>
          <div>
            <p className="text-sm font-semibold">Permissions</p>
            <ul className="mt-2 divide-y divide-border rounded-lg border border-border">{PERMISSIONS.map((item) => { const on = item.levels.includes(person.level); return <li key={item.label} className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-[15px] ${on ? 'text-fg' : 'text-muted'}`}><span>{item.label}</span>{on ? <Check aria-label="Allowed" className="size-4 text-ok" /> : <Minus aria-label="Not allowed" className="size-4 text-subtle" />}</li>; })}</ul>
            <p className="mt-2 text-xs text-muted">Access levels, passwords and removals are set in Glow Hub, under People.</p>
          </div>
          {person.level === 'edit' && <div className="mt-auto flex justify-end gap-3"><Button variant="outline" className="h-11 px-5 pointer-fine:h-11" disabled={busy || !draft || draft === person.role} onClick={() => setDraft(null)}>Cancel</Button><Button className="h-11 px-5 pointer-fine:h-11" disabled={busy || !draft || draft === person.role} onClick={() => void save()}>{busy ? 'Saving...' : 'Save changes'}</Button></div>}
        </aside>}
      </section>}
    </div>
  </main>;
}
