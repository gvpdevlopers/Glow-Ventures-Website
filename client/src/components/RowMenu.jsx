import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";
import { usePhoneLayout } from "./dash/listState";
import "../styles/row-menu.css";

const MENU_WIDTH = 176;
const GAP = 6;

/**
 * A "More" button for rarely used row actions (delete, restore). The menu
 * renders in a portal so table overflow never clips it, and closes on
 * Escape, Tab, outside click, scroll or resize. On phones it opens as a bottom sheet with
 * large rows and a Cancel button.
 *
 * items: [{ key, label, icon: LucideIcon, onSelect, tone?: "danger", disabled? }]
 */
export default function RowMenu({ label, items, disabled = false, trigger = null, triggerClassName = "" }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();
  const phone = usePhoneLayout();

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  useLayoutEffect(() => {
    if (!open || phone || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const menuHeight = menuRef.current?.offsetHeight || 44 * items.length + 8;
    const below = rect.bottom + GAP + menuHeight <= window.innerHeight - 8;
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    setPosition({ left, top: below ? rect.bottom + GAP : rect.top - GAP - menuHeight, above: !below });
  }, [open, phone, items.length]);

  useEffect(() => {
    if (!open) return undefined;
    menuRef.current?.querySelector("[role='menuitem']:not(:disabled)")?.focus();
    const onPointer = (event) => {
      if (menuRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return;
      close();
    };
    const onViewport = () => close();
    document.addEventListener("pointerdown", onPointer);
    // A sheet stays put while the page behind it moves; a popup follows its button, so it closes.
    if (!phone) {
      window.addEventListener("resize", onViewport);
      window.addEventListener("scroll", onViewport, true);
    }
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("resize", onViewport);
      window.removeEventListener("scroll", onViewport, true);
    };
  }, [open, phone, close]);

  const onMenuKey = (event) => {
    const entries = [...(menuRef.current?.querySelectorAll("[role='menuitem']:not(:disabled)") || [])];
    const index = entries.indexOf(document.activeElement);
    if (event.key === "Escape") { event.preventDefault(); close(true); }
    else if (event.key === "Tab") close();
    else if (event.key === "ArrowDown") { event.preventDefault(); entries[(index + 1) % entries.length]?.focus(); }
    else if (event.key === "ArrowUp") { event.preventDefault(); entries[(index - 1 + entries.length) % entries.length]?.focus(); }
    else if (event.key === "Home") { event.preventDefault(); entries[0]?.focus(); }
    else if (event.key === "End") { event.preventDefault(); entries[entries.length - 1]?.focus(); }
  };

  return <>
    <button
      ref={triggerRef}
      type="button"
      className={trigger ? `row-menu__trigger row-menu__trigger--custom ${triggerClassName}` : "dashboard-action dashboard-action--icon row-menu__trigger"}
      aria-label={label}
      title={trigger ? undefined : "More actions"}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      disabled={disabled}
      data-open={open || undefined}
      onClick={(event) => { event.stopPropagation(); setOpen((value) => !value); }}
      onKeyDown={(event) => { if (event.key === "ArrowDown" && !open) { event.preventDefault(); setOpen(true); } }}
    >
      {trigger || <MoreHorizontal size={16} strokeWidth={1.8} aria-hidden="true" />}
    </button>
    {open && typeof document !== "undefined" && createPortal(<>
      {phone && <div className="row-menu-backdrop" aria-hidden="true" />}
      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-label={label}
        className={`dashboard-ui row-menu${phone ? " row-menu--sheet" : ""}`}
        data-above={!phone && position?.above || undefined}
        style={phone ? undefined : { left: position?.left ?? -9999, top: position?.top ?? -9999, width: MENU_WIDTH }}
        onKeyDown={onMenuKey}
        onClick={(event) => event.stopPropagation()}
      >
        {phone && <p className="row-menu__title" aria-hidden="true">{label}</p>}
        {items.map(({ key, label: itemLabel, icon: Icon, onSelect, tone, disabled: itemDisabled }) => (
          <button
            key={key}
            type="button"
            role="menuitem"
            className="row-menu__item"
            data-tone={tone}
            disabled={itemDisabled}
            onClick={() => { close(true); onSelect?.(); }}
          >
            {Icon && <Icon size={15} strokeWidth={1.8} aria-hidden="true" />}
            {itemLabel}
          </button>
        ))}
        {phone && <button type="button" role="menuitem" className="row-menu__item row-menu__cancel" onClick={() => close(true)}>Cancel</button>}
      </div>
    </>, document.body)}
  </>;
}
