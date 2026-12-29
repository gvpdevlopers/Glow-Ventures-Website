import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AtSign, Boxes, Camera, ChevronRight, Music2, Play, Plus, Search, Send, Star, ThumbsUp, type LucideIcon } from 'lucide-react';
import { api } from '@relay/lib/api';
import { useCurrentUserState } from '@relay/lib/auth/use-current-user';
import { SignedOut } from '@relay/lib/auth/gates';
import { useDesk } from '@relay/lib/store';
import { Button } from '@relay/components/ui/button';
import { Input } from '@relay/components/ui/input';
import { Label } from '@relay/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@relay/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@relay/components/ui/select';
import Pagination from '../../../../components/dash/Pagination';
import usePaged from '../../../../components/dash/usePaged';
import type { Service } from '@relay/lib/services';
import { PageHead, Pill } from './relay-ui';

// Services are grouped by the platform named in them, so the long SMM list is easy to scan.
const PLATFORMS: { id: string; label: string; icon: LucideIcon; match: RegExp }[] = [
  { id: 'instagram', label: 'Instagram', icon: Camera, match: /instagram/i },
  { id: 'youtube', label: 'YouTube', icon: Play, match: /youtube/i },
  { id: 'facebook', label: 'Facebook', icon: ThumbsUp, match: /facebook/i },
  { id: 'tiktok', label: 'TikTok', icon: Music2, match: /tik\s?tok/i },
  { id: 'twitter', label: 'Twitter / X', icon: AtSign, match: /twitter|\bx\b/i },
  { id: 'telegram', label: 'Telegram', icon: Send, match: /telegram/i },
  { id: 'imdb', label: 'IMDb', icon: Star, match: /imdb/i },
];
const OTHER = { id: 'other', label: 'Other', icon: Boxes };
const platformOf = (service: Service) => PLATFORMS.find((p) => p.match.test(service.name)) ?? OTHER;

type Editor = { id?: string; serviceId: string; name: string; active?: boolean };
export function ServiceManagement() {
  const { user, isPending } = useCurrentUserState();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [platform, setPlatform] = useState('all');
  const [status, setStatus] = useState('all');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const requests = useDesk((s) => s.requests);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await api<{ services: Service[] }>('/api/services?all=true'); setServices(result.services); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load services.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { if (user?.role === 'admin') { void load(); if (!useDesk.getState().requests.length) void useDesk.getState().load().catch(() => {}); } }, [user?.role, load]);

  // Requests logged against each service, so a troublesome one stands out.
  const issues = useMemo(() => { const counts = new Map<string, number>(); for (const r of requests) if (r.service?.ref) counts.set(r.service.ref, (counts.get(r.service.ref) ?? 0) + 1); return counts; }, [requests]);
  const groups = useMemo(() => { const counts = new Map<string, number>(); for (const s of services) { const id = platformOf(s).id; counts.set(id, (counts.get(id) ?? 0) + 1); } return [...PLATFORMS, OTHER].filter((p) => counts.get(p.id)).map((p) => ({ ...p, count: counts.get(p.id)! })); }, [services]);
  const filtered = useMemo(() => { const query = search.trim().toLowerCase(); return services.filter((s) => (platform === 'all' || platformOf(s).id === platform) && (status === 'all' || (status === 'active') === s.active) && (!query || `${s.serviceId} ${s.name}`.toLowerCase().includes(query))); }, [services, platform, status, search]);
  const paged = usePaged(filtered, { size: 25, resetKey: [platform, status, search].join('|') });

  if (isPending) return <div className="grid min-h-dvh place-items-center bg-bg text-fg">Loading workspace...</div>;
  if (!user) return <SignedOut />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;

  async function save(e: FormEvent) {
    e.preventDefault(); if (!editor || busy) return; setBusy(true);
    try {
      await api(editor.id ? `/api/services/${editor.id}` : '/api/services', { method: editor.id ? 'PATCH' : 'POST', body: JSON.stringify({ serviceId: editor.serviceId.trim(), name: editor.name.trim() }) });
      setEditor(null); await load(); toast.success(editor.id ? 'Service updated.' : 'Service created.');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to save service.'); }
    finally { setBusy(false); }
  }
  async function toggle(editing: Editor) {
    if (!editing.id) return; setBusy(true);
    try { await api(`/api/services/${editing.id}`, { method: 'PATCH', body: JSON.stringify({ active: !editing.active }) }); setEditor(null); await load(); toast.success(editing.active ? 'Service deactivated.' : 'Service activated.'); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to update service.'); }
    finally { setBusy(false); }
  }
  const sideItem = (id: string, label: string, count: number) => <button key={id} type="button" aria-pressed={platform === id} onClick={() => setPlatform(id)} className={`flex flex-none items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-left text-[15px] transition-colors ${platform === id ? 'bg-surface-2 font-semibold text-fg' : 'text-muted hover:bg-surface-2/60 hover:text-fg'}`}><span>{label}</span><span className="tabular-nums">{count}</span></button>;

  return <main className="min-h-dvh bg-bg text-fg">
    <div className="relay-page space-y-6">
      <PageHead title="Services" line="The SMM services people can pick when they log a request." actions={<Button className="h-11 px-4 text-[15px] pointer-fine:h-11" onClick={() => setEditor({ serviceId: '', name: '' })}><Plus /> Add service</Button>} />
      <section aria-label="Services" className="overflow-hidden rounded-xl border border-border bg-surface lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="Platforms" className="flex gap-1 overflow-x-auto border-b border-border p-3 lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r lg:p-4">
          {sideItem('all', 'All services', services.length)}
          {groups.map((g) => sideItem(g.id, g.label, g.count))}
        </nav>
        <div className="min-w-0">
          <div className="flex flex-wrap gap-3 p-4">
            <div className="relative min-w-0 flex-1 sm:max-w-md"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" /><Input aria-label="Search services" placeholder="Search ID or name" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Status" className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent></Select>
          </div>
          {error ? <div role="alert" className="flex items-center gap-3 border-t border-border p-5 text-sm text-muted">{error} <Button variant="outline" onClick={() => void load()}>Retry</Button></div>
            : loading && !services.length ? <p className="border-t border-border p-5 text-sm text-muted">Loading services...</p>
            : filtered.length === 0 ? <p className="border-t border-border p-5 text-sm text-muted">{services.length ? 'No services match.' : 'No services yet. Add one to get started.'}</p>
            : <div className="overflow-x-auto border-t border-border"><table className="relay-table min-w-[720px]">
              <thead className="bg-surface-2/60"><tr><th>Service</th><th>Platform</th><th className="text-right">Requests</th><th>Status</th><th><span className="sr-only">Edit</span></th></tr></thead>
              <tbody>{paged.pageItems.map((service) => { const p = platformOf(service); const Icon = p.icon; return <tr key={service.id} data-row onClick={() => setEditor({ id: service.id, serviceId: service.serviceId, name: service.name, active: service.active })}>
                <td><div className="flex items-center gap-3.5"><span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg border border-border text-fg"><Icon className="size-[18px]" /></span><div className="min-w-0"><p className="max-w-[34rem] font-semibold leading-snug text-fg [overflow-wrap:anywhere]">{service.name}</p><p className="text-sm tabular-nums text-muted">ID {service.serviceId}</p></div></div></td>
                <td className="whitespace-nowrap">{p.label}</td>
                <td className="text-right tabular-nums">{issues.get(service.id) ?? 0}</td>
                <td><Pill tone={service.active ? 'ok' : 'neutral'} dot>{service.active ? 'Active' : 'Inactive'}</Pill></td>
                <td className="w-12"><button type="button" aria-label={`Edit ${service.name}`} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg" onClick={(e) => { e.stopPropagation(); setEditor({ id: service.id, serviceId: service.serviceId, name: service.name, active: service.active }); }}><ChevronRight className="size-5" /></button></td>
              </tr>; })}</tbody>
            </table></div>}
          {filtered.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-1"><p className="py-3 text-sm text-muted">Showing {filtered.length} {filtered.length === 1 ? 'service' : 'services'}</p><Pagination paged={paged} label="services" /></div>}
        </div>
      </section>
    </div>
    <Dialog open={editor !== null} onOpenChange={open => {if (!open && !busy) setEditor(null);}}><DialogContent><DialogTitle>{editor?.id ? 'Edit service' : 'Add service'}</DialogTitle><DialogDescription>Enter the service ID and name used by your team.</DialogDescription>{editor && <form onSubmit={save} className="mt-5 space-y-4"><div className="space-y-2"><Label htmlFor="service-id">Service ID</Label><Input id="service-id" required maxLength={100} value={editor.serviceId} onChange={e=>setEditor({...editor,serviceId:e.target.value})} disabled={busy}/></div><div className="space-y-2"><Label htmlFor="service-name">Service name</Label><Input id="service-name" required maxLength={200} value={editor.name} onChange={e=>setEditor({...editor,name:e.target.value})} disabled={busy}/></div>
      <div className="flex flex-wrap items-center gap-2 pt-1">{editor.id && <Button type="button" variant="outline" disabled={busy} onClick={() => void toggle(editor)}>{editor.active ? 'Deactivate' : 'Activate'}</Button>}<span className="flex-1" /><Button type="button" variant="outline" disabled={busy} onClick={()=>setEditor(null)}>Cancel</Button><Button disabled={busy}>{busy ? 'Saving...' : 'Save service'}</Button></div></form>}</DialogContent></Dialog>
  </main>;
}
