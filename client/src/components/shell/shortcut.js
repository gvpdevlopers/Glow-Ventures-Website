const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** How the quick-jump shortcut is written on this computer. */
export const shortcutLabel = isMac ? "⌘K" : "Ctrl K";
export const shortcutKeys = isMac ? "Meta+K" : "Control+K";
