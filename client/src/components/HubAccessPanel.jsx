import { useState } from "react";
import ModuleAccessEditor from "./ModuleAccessEditor";
import InviteLinkBox from "./InviteLinkBox";
import adminUserService from "../services/adminUserService";
import { SaveStatus } from "./dash/form";
import { useSaveStatus } from "./dash/formState";

const sameAccess = (a = [], b = []) => {
  const key = (list) => [...list].map((entry) => `${entry.key}:${entry.level}`).sort().join("|");
  return key(a) === key(b);
};

// Glow Hub access for staff and admins: modules, owner status and invite links.
export default function HubAccessPanel({ user, onSaved }) {
  const owner = user.role === "admin" && user.isOwner === true;
  const saved = (user.access || []).filter((entry) => !(user.role === "admin" && entry.key === "content"));
  const [modules, setModules] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState(null);
  const [inviting, setInviting] = useState(false);
  const [ownerSaving, setOwnerSaving] = useState(false);
  const [moduleStatus, markModules] = useSaveStatus();
  const [ownerStatus, markOwner] = useSaveStatus();

  const saveModules = async (event) => {
    event.preventDefault(); setSaving(true); markModules("saving");
    try {
      const response = await adminUserService.updateModules(user._id, modules);
      onSaved(response.user); markModules("saved");
    } catch (failure) { markModules("failed", failure.response?.data?.message || "Couldn't save module access. Try again."); }
    finally { setSaving(false); }
  };

  const toggleOwner = async () => {
    setOwnerSaving(true); markOwner("saving");
    try {
      const response = await adminUserService.updateOwner(user._id, !owner);
      onSaved(response.user); markOwner("saved", owner ? "No longer an owner" : "Now an owner");
    } catch (failure) { markOwner("failed", failure.response?.data?.message || "Couldn't change owner status. Try again."); }
    finally { setOwnerSaving(false); }
  };

  const makeInvite = async () => {
    setInviting(true); setError("");
    try {
      const response = await adminUserService.createInvite(user._id);
      setInvite({ link: response.inviteLink, expiresAt: response.inviteExpiresAt });
    } catch (failure) { setError(failure.response?.data?.message || "Unable to create an invite link."); }
    finally { setInviting(false); }
  };

  return <section className="dash-section mt-6 space-y-4">
    <div>
      <h2 className="text-base font-semibold text-zinc-900">Module access</h2>
      <p className="mt-1 text-xs leading-5 text-zinc-500">Modules this person can open.</p>
    </div>

    {owner
      ? <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-600">Owners can open every module.</p>
      : <form onSubmit={saveModules} className="space-y-3">
        <ModuleAccessEditor role={user.role} value={modules} onChange={setModules} disabled={saving} />
        <button type="submit" disabled={saving || sameAccess(modules, saved)}
          className="dashboard-action dashboard-action--primary inline-flex min-h-11 items-center justify-center rounded-xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? "Saving…" : "Save module access"}
        </button>
        <SaveStatus status={moduleStatus} className="ml-3" />
      </form>}

    {user.role === "admin" && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
      <div>
        <p className="text-sm font-medium text-zinc-900">Owner</p>
        <p className="mt-1 text-xs leading-5 text-zinc-500">Manages admins and sees the activity log. Only an owner can change this.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
      <SaveStatus status={ownerStatus} />
      <button type="button" onClick={toggleOwner} disabled={ownerSaving || !user.isActive}
        className="dashboard-action inline-flex min-h-10 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50">
        {ownerSaving ? "Saving…" : owner ? "Remove owner" : "Make owner"}
      </button>
      </div>
    </div>}

    <div className="space-y-3 border-t border-zinc-100 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-zinc-900">Invite link</p>
          <p className="mt-1 text-xs leading-5 text-zinc-500">Lets this person set their own password.</p>
        </div>
        <button type="button" onClick={makeInvite} disabled={inviting || !user.isActive}
          className="dashboard-action inline-flex min-h-10 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50">
          {inviting ? "Creating..." : invite ? "Create a new link" : "Create invite link"}
        </button>
      </div>
      {invite && <InviteLinkBox title={null} link={invite.link} expiresAt={invite.expiresAt} />}
    </div>

    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </section>;
}
