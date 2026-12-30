import ModuleState from "../../../components/dash/ModuleState";

/* A Ranking page whose first load failed, in the same words and look as the rest of the hub. */
export default function LoadFailed({ error, what = "this page", onRetry, compact = false }) {
  const message = String((typeof error === "string" ? error : error?.message) || "");
  const kind = /not set up/i.test(message) ? "setup" : /network|reach|timed? ?out|unavailable|503|502|504/i.test(message) ? "unavailable" : "error";
  return <ModuleState kind={kind} module="Rankings" what={what} detail={message} onRetry={onRetry} compact={compact} />;
}
