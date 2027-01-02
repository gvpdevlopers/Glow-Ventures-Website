import { useEffect, useState } from "react";
import { loadTemplates } from "./templateCache";

/** A menu of saved replies; picking one hands it to onPick. */
export default function TemplatePicker({ onPick, disabled }) {
  const [templates, setTemplates] = useState([]);
  useEffect(() => { let live = true; loadTemplates().then((list) => { if (live) setTemplates(list); }).catch(() => {}); return () => { live = false; }; }, []);
  if (!templates.length) return null;
  return <select className="etf-control etf-control--inline" aria-label="Insert a saved reply" value="" disabled={disabled}
    onChange={(event) => { const picked = templates.find((item) => item.id === event.target.value); if (picked) onPick(picked); }}>
    <option value="">Insert saved reply…</option>
    {templates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
  </select>;
}
