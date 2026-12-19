import { useCurrentUserState } from './use-current-user';

// Signing out and passwords live in Glow Hub, so this only shows who is working.
export function UserButton() {
  const { user } = useCurrentUserState();
  if (!user) return null;
  const label = user.displayName || user.primaryEmail || 'Account';
  return <span className="flex h-11 items-center gap-2 rounded-md px-2 text-fg" title={user.primaryEmail}>
    <span className="grid h-8 w-8 place-items-center rounded-full bg-surface-2 text-sm font-medium" aria-hidden="true">{label.charAt(0).toUpperCase()}</span>
    <span className="text-sm font-medium">{label}</span>
  </span>;
}

/** Shown when the hub session has ended; the hub page sends people to sign in. */
export function SignedOut() {
  return <div className="grid min-h-dvh place-items-center bg-bg p-6 text-center text-sm text-muted">
    <p>Your Glow Hub session ended. <a className="font-medium text-fg underline" href="/login" target="_top">Sign in again</a></p>
  </div>;
}
