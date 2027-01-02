import { create } from 'zustand';
import { toast } from 'sonner';
import { api } from './api';
import { TERMINAL_STATUSES, type Flag, type Role, type Status, type SupportRequest, type RequestType, type Channel } from './types';
type RequestRecord = SupportRequest & { version: number };
type Input = { assigneeId?: string; serviceRef?: string; orderId: string; type: RequestType; channel: Channel; notes: string; allowDuplicate?: boolean };
export type Created = { id: string; lookupError: string | null };
export type CheckOutcome = 'unchanged' | 'unresolved' | 'resolved';
type State = { role: Role; requests: RequestRecord[]; undoStack: { id: string; version: number } | null; setRole: (r: Role) => void; load: () => Promise<void>; createRequest: (i: Input) => Promise<Created>; setFlag: (id: string, flag: Flag) => Promise<void>; setStatus: (id: string, status: Status, note?: string, amount?: number) => Promise<void>; addNote: (id: string, note: string) => Promise<void>; refreshOrder: (id: string) => Promise<void>; assign: (id: string, assigneeId: string) => Promise<void>; check: (id: string, note?: string, outcome?: CheckOutcome) => Promise<void>; undo: () => Promise<boolean>; resetDemo: () => void };
export const useDesk = create<State>((set, get) => {
  async function action(id: string, body: object) {
    const current = get().requests.find((r) => r.id === id);
    if (!current) throw new Error('Request not found.');
    try {
      const result = await api<{request: RequestRecord}>(`/api/requests/${id}/actions`, { method: 'POST', body: JSON.stringify({ ...body, version: current.version }) });
      set({ requests: get().requests.map((r) => r.id === id ? result.request : r), undoStack: {id, version: result.request.version} });
    } catch (error) { await get().load().catch(() => {}); throw error; }
  }
  return { role: 'team', requests: [], undoStack: null, setRole: (role) => set({ role }),
    load: async () => { const requests: RequestRecord[] = []; let more = true; while (more) { const result = await api<{requests: RequestRecord[]; hasMore?: boolean}>(`/api/requests?limit=500&offset=${requests.length}`); requests.push(...result.requests); more = Boolean(result.hasMore) && result.requests.length > 0; } set({ requests }); },
    createRequest: async (input) => { const result = await api<{request: RequestRecord; lookupError?: string | null}>('/api/requests', { method: 'POST', body: JSON.stringify(input) }); set({ requests: [result.request, ...get().requests], undoStack: {id: result.request.id, version: result.request.version} }); return { id: result.request.id, lookupError: result.lookupError ?? null }; },
    setFlag: (id, flag) => action(id, { action: 'flag', flag }),
    setStatus: (id, status, note, amount) => action(id, { action: 'status', status, note, amount }),
    addNote: (id, note) => action(id, { action: 'note', note }),
    refreshOrder: (id) => action(id, { action: 'refresh' }),
    assign: (id, assigneeId) => action(id, { action: 'assign', assigneeId }),
    check: (id, note, outcome = 'unchanged') => action(id, { action: 'check', note, outcome }),
    undo: async () => { const last = get().undoStack; if (!last) return false; try { const result = await api<{deleted?: boolean; request?: RequestRecord}>(`/api/requests/${last.id}/undo`, {method:'POST',body:JSON.stringify({version:last.version})}); set({undoStack:null,requests:result.deleted ? get().requests.filter(r=>r.id!==last.id) : get().requests.map(r=>r.id===last.id && result.request ? result.request : r)}); return true; } catch (error) { set({undoStack:null}); await get().load().catch(() => {}); toast.error(error instanceof Error ? error.message : 'Unable to undo.'); return false; } }, resetDemo: () => {} };
});
export function openDuplicates(requests: SupportRequest[], orderId: string, exceptId?: string) { return requests.filter((r) => r.orderId === orderId.trim() && r.id !== exceptId && !TERMINAL_STATUSES.includes(r.status)); }
export function serviceHealth(requests: SupportRequest[], now = Date.now()) { const counts = new Map<string, {n: number; types: Set<string>}>(); for (const r of requests) { if (now - new Date(r.createdAt).getTime() > 7 * 86400000 || r.type === 'speedup' || !r.order.service) continue; const cur = counts.get(r.order.service) ?? { n: 0, types: new Set<string>() }; cur.n++; cur.types.add(r.type); counts.set(r.order.service, cur); } return [...counts.entries()].filter(([,v]) => v.n >= 3).map(([service,v]) => ({service,count:v.n,types:[...v.types]})).sort((a,b) => b.count-a.count); }
