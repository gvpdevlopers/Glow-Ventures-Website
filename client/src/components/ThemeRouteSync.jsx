import { useLocation } from "react-router-dom";
import { useThemeRouteSync } from "../theme/hubTheme";

export default function ThemeRouteSync() {
  useThemeRouteSync(useLocation().pathname);
  return null;
}
