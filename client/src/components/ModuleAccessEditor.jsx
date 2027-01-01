import { useEffect, useState } from "react";
import CustomSelect from "./CustomSelect";
import hubService from "../services/hubService";
import { LEVEL_HINTS, LEVEL_OPTIONS, levelLabel } from "../utils/hubAccess";
import { SkeletonText } from "./dash/Skeleton";

// Admins always keep Content at manage (server/utils/moduleAccess.js), so it is shown locked.
const lockedFor = (role, key) => role === "admin" && key === "content";

export default function ModuleAccessEditor({ value = [], onChange, role, disabled = false }) {
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    hubService.getModuleOverview().then((response) => {
      if (!cancelled) { setModules(Array.isArray(response.modules) ? response.modules : []); setError(""); }
    }).catch(() => { if (!cancelled) setError("Unable to load modules."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  const active = modules.filter((module) => module.status === "active");
  const planned = modules.filter((module) => module.status !== "active");
  const entry = (key) => value.find((item) => item.key === key);
  const toggle = (key) => onChange(entry(key)
    ? value.filter((item) => item.key !== key)
    : [...value, { key, level: "edit" }]);
  const setLevel = (key, level) => onChange(value.map((item) => item.key === key ? { ...item, level } : item));

  return <fieldset disabled={disabled} className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
    <legend className="px-1 text-sm font-semibold">Modules</legend>
    {loading && <SkeletonText lines={4} label="Loading modules" />}
    {error && <p role="alert" className="text-sm text-red-700">{error} <button type="button" className="underline" onClick={() => { setLoading(true); setAttempt((n) => n + 1); }}>Retry</button></p>}
    {active.map((module) => {
      const locked = lockedFor(role, module.key);
      const current = locked ? { key: module.key, level: "manage" } : entry(module.key);
      return <div key={module.key} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white p-3">
        <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
          <input type="checkbox" className="dash-check mt-0.5" checked={Boolean(current)} disabled={locked}
            onChange={() => toggle(module.key)} />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-zinc-900">{module.name}</span>
            <span className="block text-xs leading-5 text-zinc-500">{locked ? "Admins always manage Content." : module.description}</span>
            {current && LEVEL_HINTS[module.key]?.[current.level] && <span className="mt-1 block text-xs leading-5 text-zinc-700">{levelLabel(current.level)}: {LEVEL_HINTS[module.key][current.level]}</span>}
          </span>
        </label>
        {current && <div className="w-40">
          <CustomSelect compact aria-label={`${module.name} access level`} value={current.level} disabled={disabled || locked}
            onChange={(level) => setLevel(module.key, level)} options={LEVEL_OPTIONS} />
        </div>}
      </div>;
    })}
    {!loading && !error && planned.length > 0 && <p className="text-xs leading-5 text-zinc-500">
      Coming later: {planned.map((module) => module.name).join(", ")}. They can be assigned once they go live.
    </p>}
    <p className="text-xs leading-5 text-zinc-500">In most modules, Can view opens it read-only, Can edit allows day-to-day work and Can manage also covers its settings. Where a module differs, the line under it says so.</p>
  </fieldset>;
}
