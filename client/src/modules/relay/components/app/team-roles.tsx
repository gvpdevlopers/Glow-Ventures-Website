import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@relay/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@relay/components/ui/select';
import { api } from '@relay/lib/api';
import { SignedOut, UserButton } from '@relay/lib/auth/gates';
import { useCurrentUserState } from '@relay/lib/auth/use-current-user';
import { ThemeToggle } from './theme-toggle';

// Who has Relay Desk, at which level, and whether edit-level people act as
// Team or Senior. People, passwords and levels are managed in Glow Hub.
type Person = { id: string; name: string; email: string; level: 'view' | 'edit' | 'manage'; role: 'admin' | 'senior' | 'team' | 'viewer' };
const levelText = { manage: 'Admin (manage)', edit: 'Works requests (edit)', view: 'View only' };

export function TeamRoles() {
  const { user, isPending } = useCurrentUserState();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  async function load() {
    setError('');
    try { setPeople((await api<{ people: Person[] }>('/api/team')).people); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load the team.'); }
  }
  useEffect(() => { if (user?.role === 'admin') void load(); }, [user?.role]);
  if (isPending) return <div className="grid min-h-dvh place-items-center bg-bg text-fg">Loading workspace...</div>;
  if (!user) return <SignedOut />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  async function setRole(person: Person, role: string) {
    setBusy(person.id);
    try {
      await api(`/api/team/${person.id}`, { method: 'PATCH', body: JSON.stringify({ role }) });
      setPeople((list) => list?.map((item) => item.id === person.id ? { ...item, role: role as Person['role'] } : item) ?? null);
      toast.success(`${person.name} now acts as ${role === 'senior' ? 'Senior' : 'Team'}.`);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to change the role.'); }
    finally { setBusy(''); }
  }
  return <main className="min-h-dvh bg-bg text-fg">
    <header className="sticky top-0 z-20 border-b border-border bg-bg/90 backdrop-blur"><div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3"><Link to="/" className="mr-auto text-lg font-medium">Relay Desk</Link><ThemeToggle /><UserButton /></div></header>
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="mt-2 text-3xl font-medium">Team roles</h1><p className="mt-2 max-w-2xl text-sm text-muted">Choose whether each person acts as Team or Senior. Add people, remove them, reset passwords and change access levels in Glow Hub, under People.</p></div>
        <Button variant="outline" onClick={() => void load()}>Refresh</Button>
      </div>
      {error && <p role="alert" className="rounded-lg border border-danger/30 p-4 text-sm text-danger">{error}</p>}
      {!people && !error && <p className="text-sm text-muted">Loading the team...</p>}
      {people && <section className="overflow-x-auto rounded-xl border border-border bg-surface" aria-label="Team roles">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="text-muted"><tr><th className="p-4">Person</th><th className="p-4">Access</th><th className="p-4">Acts as</th></tr></thead>
          <tbody>{people.map((person) => <tr key={person.id} className="border-t border-border">
            <td className="p-4"><p className="font-medium">{person.name}</p><p className="text-xs text-muted">{person.email}</p></td>
            <td className="p-4 text-muted">{levelText[person.level]}</td>
            <td className="p-4">{person.level === 'edit'
              ? <Select value={person.role} disabled={busy === person.id} onValueChange={(role) => void setRole(person, role)}>
                  <SelectTrigger aria-label={`Role for ${person.name}`} className="h-9 w-32 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="team">Team</SelectItem><SelectItem value="senior">Senior</SelectItem></SelectContent>
                </Select>
              : <span className="text-muted">{person.level === 'manage' ? 'Senior' : 'No changes'}</span>}</td>
          </tr>)}</tbody>
        </table>
      </section>}
    </div>
  </main>;
}
