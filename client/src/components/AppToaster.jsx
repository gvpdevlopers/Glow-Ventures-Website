import { useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { useThemePreference } from "../theme/hubTheme";

// Same address test as theme/hubTheme.js: the public website is always light.
const DASHBOARD_PATH = /^\/(hub|admin|staff|dashboard|m)(\/|$)/;

/** Toasts in the page's own theme, so a dark dashboard does not flash white notices. */
export default function AppToaster() {
  const { pathname } = useLocation();
  const { theme } = useThemePreference();
  return <Toaster position="top-right" richColors closeButton theme={DASHBOARD_PATH.test(pathname) ? theme : "light"} />;
}
