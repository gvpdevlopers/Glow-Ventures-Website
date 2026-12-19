import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Plus, Search } from 'lucide-react';
import { api } from '@relay/lib/api';
import { useCurrentUserState } from '@relay/lib/auth/use-current-user';
import { SignedOut, UserButton } from '@relay/lib/auth/gates';
import { ThemeToggle } from './theme-toggle';
import { Button } from '@relay/components/ui/button';
import { Input } from '@relay/components/ui/input';
import { Label } from '@relay/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@relay/components/ui/dialog';
import type { Service } from '@relay/lib/services';

type Editor = { id?: string; serviceId: string; name: string };
export function ServiceManagement() {
  const { user, isPending } = useCurrentUserState();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await api<{ services: Service[] }>('/api/services?all=true'); setServices(result.services); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load services.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { if (user?.role === 'admin') void load(); }, [user?.role, load]);
  if (isPending) return <div className="grid min-h-dvh place-items-center bg-bg text-fg">Loading workspace...</div>;
  if (!user) return <SignedOut />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  const filtered = services.filter((service) => `${service.serviceId} ${service.name}`.toLowerCase().includes(search.trim().toLowerCase()));
  async function save(e: FormEvent) {
    e.preventDefault(); if (!editor || busy) return; setBusy(true);
    try {
      await api(editor.id ? `/api/services/${editor.id}` : '/api/services', { method: editor.id ? 'PATCH' : 'POST', body: JSON.stringify({ serviceId: editor.serviceId.trim(), name: editor.name.trim() }) });
      setEditor(null); await load(); toast.success(editor.id ? 'Service updated.' : 'Service created.');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to save service.'); }
    finally { setBusy(false); }
  }
  async function toggle(service: Service) {
    setBusy(true);
    try { await api(`/api/services/${service.id}`, { method: 'PATCH', body: JSON.stringify({ active: !service.active }) }); await load(); toast.success(service.active ? 'Service deactivated.' : 'Service activated.'); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to update service.'); }
    finally { setBusy(false); }
  }
  return <main className="min-h-dvh bg-bg text-fg">
    <header className="sticky top-0 z-20 border-b border-border bg-bg/90 backdrop-blur"><div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3"><Link to="/" className="mr-auto text-lg font-medium tracking-tight">Relay Desk</Link><ThemeToggle/><UserButton/></div></header>
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="mt-2 text-3xl font-medium tracking-tight">Services</h1></div><Button onClick={() => setEditor({serviceId:'',name:''})}><Plus/> Add service</Button></div>
      <section className="rounded-xl border border-border bg-surface" aria-label="Services"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5"><h2 className="font-medium">Services <span className="text-muted">({services.length})</span></h2><div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle"/><Input aria-label="Search services" placeholder="Search ID or name" className="pl-9" value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
        {error ? <div role="alert" className="p-5 text-sm text-muted">{error} <Button variant="outline" onClick={() => void load()}>Retry</Button></div> : loading ? <p className="p-5 text-sm text-muted">Loading services...</p> : filtered.length === 0 ? <p className="p-5 text-sm text-muted">{services.length ? 'No services match your search.' : 'No services yet. Add one to get started.'}</p> : <div className="divide-y divide-border">{filtered.map(service => <div key={service.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center"><div className="min-w-0 sm:mr-auto"><p className="break-words font-medium">{service.name}</p><p className="mt-1 text-sm text-muted">Service ID: {service.serviceId}</p></div><span className="text-xs text-muted">{service.active ? 'Active' : 'Inactive'}</span><div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={() => setEditor({id:service.id,serviceId:service.serviceId,name:service.name})}>Edit</Button><Button variant="outline" disabled={busy} onClick={() => void toggle(service)}>{service.active ? 'Deactivate' : 'Activate'}</Button></div></div>)}</div>}
      </section>
    </div>
    <Dialog open={editor !== null} onOpenChange={open => {if (!open && !busy) setEditor(null);}}><DialogContent><DialogTitle>{editor?.id ? 'Edit service' : 'Add service'}</DialogTitle><DialogDescription>Enter the service ID and name used by your team.</DialogDescription>{editor && <form onSubmit={save} className="mt-5 space-y-4"><div className="space-y-2"><Label htmlFor="service-id">Service ID</Label><Input id="service-id" required maxLength={100} value={editor.serviceId} onChange={e=>setEditor({...editor,serviceId:e.target.value})} disabled={busy}/></div><div className="space-y-2"><Label htmlFor="service-name">Service name</Label><Input id="service-name" required maxLength={200} value={editor.name} onChange={e=>setEditor({...editor,name:e.target.value})} disabled={busy}/></div><div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={()=>setEditor(null)}>Cancel</Button><Button disabled={busy}>{busy ? 'Saving...' : 'Save service'}</Button></div></form>}</DialogContent></Dialog>
  </main>;
}
