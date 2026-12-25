import { useId } from "react";
import { X } from "lucide-react";
import Modal from "../Modal";
import { shortcutModifier } from "./shortcut";

const GROUPS = [
  { title: "Everywhere", keys: [
    [[shortcutModifier, "K"], "Search pages, orders and people, or run an action"],
    [["/"], "Jump to the page's search box"],
    [[shortcutModifier, "Z"], "Undo the last change while its message shows"],
    [[shortcutModifier, "↵"], "Save a form or panel"],
    [["Esc"], "Close a dialog, panel or menu"],
    [["?"], "Show these shortcuts"],
  ] },
  { title: "Orders list", keys: [
    [["J"], "Next order"],
    [["K"], "Previous order"],
    [["X"], "Tick the order you're on"],
    [["↵"], "Preview it; ↵ again on Open order opens it"],
  ] },
];

/** The hub's keyboard shortcuts, opened with "?" (also from inside module frames) or from Ctrl K. */
export default function ShortcutsHelp({ open, onClose }) {
  const id = useId();
  return <Modal open={open} onClose={onClose} titleId={`${id}-title`} className="hub-keys max-w-lg">
    <div className="hub-keys__head">
      <h2 id={`${id}-title`}>Keyboard shortcuts</h2>
      <button type="button" className="dash-sheet__close" aria-label="Close" data-modal-initial-focus onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </div>
    {GROUPS.map((group) => <section key={group.title} className="hub-keys__group" aria-label={group.title}>
      <h3>{group.title}</h3>
      <dl>
        {group.keys.map(([keys, what]) => <div key={what}>
          <dt>{keys.map((key) => <kbd key={key}>{key}</kbd>)}</dt>
          <dd>{what}</dd>
        </div>)}
      </dl>
    </section>)}
  </Modal>;
}
