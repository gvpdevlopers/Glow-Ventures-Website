import { Check, Pause, X } from "lucide-react";

const STEPS = ["Placed", "Confirmed", "In progress", "Completed"];
const STEP_OF = { pending: 0, processing: 1, confirmed: 1, in_progress: 2, on_hold: 2, completed: 3, delivered: 3 };

/** Where an order is, as four steps. On hold pauses the current step; cancelled ends the track. */
export default function OrderProgress({ status }) {
  const value = String(status || "pending").toLowerCase();
  const ended = value === "cancelled" || value === "rejected";
  const held = value === "on_hold";
  const current = ended ? -1 : STEP_OF[value] ?? 0;
  const done = current === STEPS.length - 1;
  const fill = ended ? 0 : current / (STEPS.length - 1);
  return (
    <div className="dash-progress" data-ended={ended || undefined} data-held={held || undefined}>
      <ol className="dash-progress__steps" style={{ "--fill": fill }} aria-label="Order progress">
        {STEPS.map((label, index) => {
          const state = ended ? "idle" : index < current || done ? "done" : index === current ? (held ? "held" : "current") : "idle";
          return (
            <li key={label} className="dash-progress__step" data-state={state} aria-current={state === "current" || state === "held" ? "step" : undefined}>
              <span className="dash-progress__dot" aria-hidden="true">
                {state === "done" ? <Check size={12} strokeWidth={3} /> : state === "held" ? <Pause size={11} strokeWidth={3} /> : null}
              </span>
              <span className="dash-progress__label">{state === "held" ? "On hold" : label}</span>
              <span className="sr-only">{state === "done" ? " (done)" : state === "current" ? " (current)" : state === "held" ? " (paused)" : ""}</span>
            </li>
          );
        })}
      </ol>
      {ended && <p className="dash-progress__ended"><X size={14} aria-hidden="true" />{value === "rejected" ? "This order was rejected." : "This order was cancelled."}</p>}
    </div>
  );
}
