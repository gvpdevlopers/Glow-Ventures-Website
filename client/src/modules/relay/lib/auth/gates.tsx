
/** Shown when the hub session has ended; the hub page sends people to sign in. */
export function SignedOut() {
  return <div className="grid min-h-dvh place-items-center bg-bg p-6 text-center text-sm text-muted">
    <p>Your Glow Hub session ended. <a className="font-medium text-fg underline" href="/login" target="_top">Sign in again</a></p>
  </div>;
}
