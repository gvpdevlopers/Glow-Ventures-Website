import { useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopyTextButton({ value, label }) {
  const [state, setState] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setState("Copied"); }
    catch { setState("Copy failed. Select the text to copy it."); }
  };
  return <span className="employee-copy-wrap"><button type="button" className="employee-copy-button" onClick={copy} aria-label={`Copy ${label}`}><span aria-hidden="true">{state === "Copied" ? <Check size={14} /> : <Copy size={14} />}</span>{state === "Copied" ? "Copied" : "Copy"}</button><span className="employee-copy-feedback" role="status">{state !== "Copied" ? state : ""}</span></span>;
}
