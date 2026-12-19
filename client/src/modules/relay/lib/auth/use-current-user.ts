import { useEffect, useState } from 'react';
import { api } from '@relay/lib/api';
export type AppUser = { id: string; displayName: string; primaryEmail: string; role: string };
type ServerUser = { id: string; name: string; email: string; role: string };
export function useCurrentUserState() {
  const [state, setState] = useState<{user: AppUser | null; isPending: boolean}>({ user: null, isPending: true });
  useEffect(() => { let live = true; const load = async () => { try { const data = await api<{user: ServerUser}>('/api/auth/me'); if (live) setState({ user: { id: data.user.id, displayName: data.user.name, primaryEmail: data.user.email, role: data.user.role }, isPending: false }); } catch { if (live) setState({ user: null, isPending: false }); } }; void load(); const timer = window.setInterval(load, 20000); return () => { live = false; window.clearInterval(timer); }; }, []);
  return state;
}
