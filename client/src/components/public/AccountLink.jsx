import { Link } from "react-router-dom";

// The combined app keeps its original account routing. Public mode hands off
// with a real document navigation to the separately hosted dashboard.
export default function AccountLink({ children, to = "/login", ...props }) {
  if (import.meta.env.MODE === "public" && to === "/login") {
    return <a href={import.meta.env.VITE_DASHBOARD_URL || "/login"} {...props}>{children}</a>;
  }
  return <Link to={to} {...props}>{children}</Link>;
}
