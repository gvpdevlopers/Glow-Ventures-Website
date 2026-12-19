import { useCallback } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";
import { levelLabel } from "../../utils/hubAccess";

const greeting = () => {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

export default function HubHome() {
  const { user } = useAuth();
  const load = useCallback(async () => (await hubService.getMyModules()).modules || [], []);
  const { data, loading, error, reload } = useAsyncResource(load, {
    initialData: user?.hub?.modules || [], errorMessage: "Unable to load your modules.",
  });
  const modules = data || [];
  const firstName = String(user?.name || "").trim().split(/\s+/)[0];

  return <div className="mx-auto max-w-[1100px] animate-fade-up">
    <header>
      <p className="text-sm text-zinc-500">{greeting()}{firstName ? `, ${firstName}` : ""}</p>
      <h1 className="mt-1 text-3xl font-medium tracking-tight text-zinc-900">Your modules</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-500">Everything you have access to at Glow Ventures. Ask an admin if something is missing.</p>
    </header>

    {error && <p role="alert" className="mt-6 text-sm text-red-700">{error} <button type="button" className="underline" onClick={() => reload()}>Retry</button></p>}

    {!loading && !error && modules.length === 0 && <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center">
      <p className="text-sm font-medium text-zinc-900">No modules yet</p>
      <p className="mt-1 text-sm text-zinc-500">An admin needs to give you access before anything shows up here.</p>
    </div>}

    {modules.length > 0 && <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {modules.map((module) => <li key={module.key}>
        <Link to={module.path} className="group flex h-full flex-col rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-300 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900">
          <span className="flex items-start justify-between gap-3">
            <span className="text-base font-medium text-zinc-900">{module.name}</span>
            <ArrowUpRight size={18} strokeWidth={1.6} aria-hidden="true" className="text-zinc-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-zinc-900" />
          </span>
          <span className="mt-2 flex-1 text-sm leading-6 text-zinc-500">{module.description}</span>
          <span className="mt-4 text-xs font-medium text-zinc-400">{levelLabel(module.level)}</span>
        </Link>
      </li>)}
    </ul>}
  </div>;
}
