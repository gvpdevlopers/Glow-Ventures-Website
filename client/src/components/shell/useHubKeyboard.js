import { useEffect } from "react";

const typing = (element) => element instanceof HTMLElement
  && (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName) || element.getAttribute("role") === "combobox");

const visible = (element) => element.offsetParent !== null || element.getClientRects().length > 0;

/** The page's own search box: a search input, or a text input whose label or placeholder starts with "Search". */
export function findPageSearch(root = document) {
  const main = root.querySelector("#hub-main") || root;
  const candidates = main.querySelectorAll('input[type="search"], input[placeholder^="Search" i], input[aria-label^="Search" i]');
  return [...candidates].find((input) => visible(input) && !input.disabled) || null;
}

/**
 * Keyboard help for every hub screen:
 * - "/" jumps to the page's search box (when not typing somewhere already).
 * - After a save that fails validation, focus moves to the first field marked aria-invalid,
 *   so the problem is where the cursor is and is read out by screen readers.
 */
export default function useHubKeyboard() {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (typing(document.activeElement) || document.querySelector("dialog[open]")) return;
      const search = findPageSearch();
      if (!search) return;
      event.preventDefault();
      search.focus();
      search.select?.();
    };

    let timer = 0;
    const afterSubmit = (scope) => {
      clearTimeout(timer);
      // Give the screen a moment to render its error messages.
      timer = window.setTimeout(() => {
        if (!scope?.isConnected) return;
        const active = document.activeElement;
        if (active?.closest?.('[aria-invalid="true"]') || active?.getAttribute?.("aria-invalid") === "true") return;
        const invalid = [...scope.querySelectorAll('[aria-invalid="true"]')].find(visible);
        if (!invalid) return;
        const target = invalid.matches("input, textarea, select, button, [tabindex]") ? invalid : invalid.querySelector("input, textarea, select, button, [tabindex]") || invalid;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }, 120);
    };
    const scopeOf = (element) => element.closest("form") || element.closest("dialog") || element.closest("#hub-main");
    const onSubmit = (event) => afterSubmit(scopeOf(event.target));
    const onClick = (event) => {
      const button = event.target.closest?.('button[type="submit"], .dashboard-action--primary');
      if (button && !button.disabled) afterSubmit(scopeOf(button));
    };

    window.addEventListener("keydown", onKey);
    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("click", onClick, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("submit", onSubmit, true);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
}
