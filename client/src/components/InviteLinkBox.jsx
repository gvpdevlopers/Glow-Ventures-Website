import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

const formatExpiry = (value) => value ? new Date(value).toLocaleString("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
}) : "";

// Shows a one-time invite link with a copy button. The link is only ever
// returned once by the server, so it is shown until the screen changes.
export default function InviteLinkBox({ link, expiresAt, title = "Invite link" }) {
  const [copied, setCopied] = useState(false);
  if (!link) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy failed. Select the link and copy it by hand.");
    }
  };
  return <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
    {title && <p className="mb-1 text-sm font-medium text-zinc-900">{title}</p>}
    <p className="text-xs leading-5 text-zinc-500">
      Send this to the person by WhatsApp or email. It works once{expiresAt ? ` and expires ${formatExpiry(expiresAt)}` : ""}.
      It is not shown again.
    </p>
    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
      <input readOnly value={link} onFocus={(event) => event.target.select()} aria-label="Invite link"
        className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-700" />
      <button type="button" onClick={copy}
        className="dashboard-action inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 transition hover:bg-zinc-100">
        {copied ? <Check size={15} strokeWidth={1.8} aria-hidden="true" /> : <Copy size={15} strokeWidth={1.8} aria-hidden="true" />}
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  </div>;
}
