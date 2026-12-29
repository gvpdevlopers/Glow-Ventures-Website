import { Crown, ShieldCheck } from "lucide-react";

// "employee" is the stored role; the hub calls it Staff.
const roles = {
  owner: { label: "Owner", style: "border-zinc-900 bg-zinc-900 text-white" },
  admin: { label: "Admin", style: "border-zinc-200 bg-zinc-50 text-zinc-700" },
  employee: { label: "Staff", style: "border-zinc-200 bg-zinc-50 text-zinc-600" },
  client: { label: "Client", style: "border-zinc-200 bg-zinc-50 text-zinc-500" },
};

/** plain: just the word, for a table column that is already labelled. */
export default function RoleBadge({ role, isOwner = false, plain = false }) {
  const stored = String(role || "").trim().toLowerCase();
  const key = stored === "admin" && isOwner ? "owner" : stored;
  const badge = roles[key] || { label: "Unknown", style: roles.client.style };
  if (plain) return <span className="text-sm text-text-primary">{badge.label}</span>;
  const Icon = key === "owner" ? Crown : key === "admin" ? ShieldCheck : null;

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${badge.style}`}>
      {Icon && <Icon size={12} strokeWidth={1.7} aria-hidden="true" />}
      {badge.label}
    </span>
  );
}
