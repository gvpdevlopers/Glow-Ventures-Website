import { Outlet } from "react-router-dom";
import { useOnlineStatus } from "../hooks/useOnlineStatus";

const OnlineOnlyRoute = () => {
  const isOnline = useOnlineStatus();

  if (!isOnline) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-page px-5 py-12 text-text-primary">
        <section className="w-full max-w-md rounded-xl border border-border bg-white p-7 text-center sm:p-9">
          <p className="text-xs font-medium text-text-subtle">
            Connection required
          </p>
          <h1 className="mt-4 text-2xl font-medium tracking-tight text-text-primary">
            You're offline
          </h1>
          <p className="mt-3 text-sm leading-6 text-text-muted">
            Connect to the internet to access your account and dashboard.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800"
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  return <Outlet />;
};

export default OnlineOnlyRoute;
