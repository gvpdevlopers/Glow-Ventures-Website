import { useId, useRef } from "react";
import { toast } from "sonner";
import { Paperclip, X } from "lucide-react";
import { fileSize, readAttachments } from "./shared";

/** Files to send with a reply or a new email. */
export default function Attachments({ files, onChange, disabled }) {
  const id = useId();
  const input = useRef(null);
  const add = async (picked) => {
    try {
      onChange([...files, ...await readAttachments(picked, files)]);
    } catch (error) {
      toast.error(error.message);
    } finally {
      if (input.current) input.current.value = "";
    }
  };
  return <div className="etf-files">
    <input ref={input} id={id} type="file" multiple className="sr-only" disabled={disabled} onChange={(event) => add([...event.target.files])} />
    <label htmlFor={id} className="dashboard-action dashboard-action--tertiary dashboard-action--compact" aria-disabled={disabled || undefined}>
      <Paperclip size={15} aria-hidden="true" />Attach files</label>
    {files.length > 0 && <ul className="etf-attachments">{files.map((file, index) => <li key={`${file.name}-${index}`}>
      {file.name} <span className="etf-optional">{fileSize(file.size)}</span>
      <button type="button" className="etf-file-remove" aria-label={`Remove ${file.name}`} disabled={disabled}
        onClick={() => onChange(files.filter((_, at) => at !== index))}><X size={13} aria-hidden="true" /></button>
    </li>)}</ul>}
  </div>;
}
