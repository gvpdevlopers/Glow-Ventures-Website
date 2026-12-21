import "../styles/dashboard.css";
import { ClipboardList, ExternalLink, LayoutDashboard, Plus } from "lucide-react";
import { toast } from "sonner";
import HubShell from "../components/shell/HubShell";
import { useAuth } from "../context/authSessionContext";

// Clients get the same frame as the team, with their own four links.
const sections = [{
  items: [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/dashboard/new-order", label: "New order", icon: Plus },
    { to: "/dashboard/orders", label: "Orders", icon: ClipboardList },
    { to: "https://ads.glowventures.org/", label: "Ads Manager", icon: ExternalLink, external: true },
  ],
}];

const DashboardLayout = () => {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      window.location.replace("/");
    } catch (error) {
      console.error("Logout failed:", error);
      toast.error(error.response?.data?.message || "Couldn't log out. Please try again.");
    }
  };

  return <HubShell sections={sections} user={user} onLogout={handleLogout} />;
};

export default DashboardLayout;
