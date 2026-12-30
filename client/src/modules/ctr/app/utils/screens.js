// Helpers for the Dec 2026 CTR screens (components/v2.jsx): which sub-tabs a person gets, account
// status names, and rate formatting.
import { useAuth } from "../contexts/AuthContext";
import { BHW_ENABLED, REDDIT_CTR_ENABLED } from "../config/platforms";

/** The pages under "Analytics" or "Accounts" this person can open, as frame paths. */
export function useSubPages(group) {
  const { isAdmin, canEdit } = useAuth();
  const area = isAdmin ? "/admin" : "/employee";
  if (group === "analytics") {
    if (!isAdmin) return [];
    return [["/admin/instagram-ctr", "Instagram CTR"], ...(REDDIT_CTR_ENABLED ? [["/admin/reddit-ctr", "Reddit CTR"]] : []), ["/admin/quora-ctr", "Quora CTR"], ...(BHW_ENABLED ? [["/admin/bhw-ctr", "BHW CTR"]] : [])];
  }
  return [
    ...(canEdit ? [[`${area}/add-accounts`, "Add accounts"]] : []),
    [`${area}/instagram`, "Instagram accounts"], [`${area}/reddit`, "Reddit accounts"], [`${area}/quora`, "Quora accounts"],
    ...(BHW_ENABLED ? [[`${area}/bhw`, "BHW accounts"]] : []),
    ...(!isAdmin && canEdit ? [["/employee/accounts", "My accounts"]] : []),
  ];
}

export const ACCOUNT_STATUS = {
  working: { label: "Working", tone: "good" },
  suspicious: { label: "Suspicious", tone: "warn" },
  not_working: { label: "Not working", tone: "bad" },
};

export const percent = (value, digits = 1) => `${(value * 100).toFixed(digits)}%`;
export const formatRate = (value) => (value == null ? "—" : percent(value));
