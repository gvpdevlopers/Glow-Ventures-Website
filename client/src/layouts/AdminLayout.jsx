import "../styles/dashboard.css";
import { AtSign, BriefcaseBusiness, Boxes, History, Mail, House, Inbox, Layers3, ListChecks, MousePointerClick, Settings2, TrendingUp, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import HubShell from "../components/shell/HubShell";
import { useAuth } from "../context/authSessionContext";
import { canOpenContent, canSeeOrderMoney, hasModule, isHubOwner, moduleLevel } from "../utils/hubAccess";
import { pages as rankingPages } from "../modules/ranking/utils/navigation";
import { relayPages } from "../modules/relay/navigation";
import { ctrHash, ctrPages, ctrTabs } from "../modules/ctr/navigation";
import { cashbookPages } from "../modules/cashbook/navigation";
import { hrPages } from "../modules/hr/navigation";
import { tasksPages } from "../modules/tasks/navigation";
import { etfPages } from "../modules/etf/navigation";

// Admins, staff and the hub share this frame. Each module is one tab in the top bar, and its
// pages show as tabs under it. Admin pages sit in the account menu.
const AdminLayout = () => {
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

  return <HubShell sections={buildSections(user)} user={user} onLogout={handleLogout} />;
};

function buildSections(user) {
  const isEmployee = user?.role === "employee";
  const isAdmin = user?.role === "admin";

  const content = !canOpenContent(user) ? [] : isEmployee
    ? [...(canSeeOrderMoney(user) ? [{ to: "/staff", label: "Overview", end: true }] : []), { to: "/staff/orders", label: "Orders" }]
    : [
      { to: "/admin", label: "Overview", end: true },
      { to: "/admin/orders", label: "Orders" },
      { to: "/admin/cod", label: "COD payments" },
      { to: "/admin/services", label: "Services" },
      { to: "/admin/packages", label: "Packages" },
      { to: "/admin/coupons", label: "Coupons" },
    ];
  const ranking = rankingPages.filter((page) => hasModule(user, "ranking", page.level || "view"))
    .map((page) => ({ to: page.path, label: page.title, end: page.path === "/m/ranking", also: page.also?.map((extra) => ({ to: extra.path, label: extra.title })) }));
  const relay = relayPages.filter((page) => hasModule(user, "relay", page.level))
    .map((page) => ({ to: page.path, label: page.title, end: true }));
  const ctrLevel = moduleLevel(user, "ctr");
  const ctr = ctrTabs(ctrPages.filter((page) => ctrHash(page, ctrLevel)));

  const cashbook = hasModule(user, "cashbook")
    ? cashbookPages(moduleLevel(user, "cashbook")).map((page) => ({ to: page.path, label: page.title, end: true }))
    : [];
  const hr = hrPages.filter((page) => hasModule(user, "hr", page.level))
    .map((page) => ({ to: page.path, label: page.title, end: page.end !== false }));

  const tasks = tasksPages.filter((page) => hasModule(user, "tasks", page.level))
    .map((page) => ({ to: page.path, label: page.title, end: page.end !== false, also: page.also?.map((extra) => ({ to: extra.path, label: extra.title })) }));

  const etf = etfPages.filter((page) => hasModule(user, "etf", page.level))
    .map((page) => ({ to: page.path, label: page.title, end: true, also: page.also?.map((extra) => ({ to: extra.path, label: extra.title })) }));

  const group = (label, icon, module, items) => (items.length ? [{ label, icon, module, items }] : []);
  const modules = [
    ...group("Tasks", ListChecks, "tasks", tasks),
    ...group("Content", Layers3, "content", content),
    ...group("SMM Support", Inbox, "relay", relay),
    ...group("ETF", AtSign, "etf", etf),
    ...group("Rankings", TrendingUp, "ranking", ranking),
    ...group("CTR Monitor", MousePointerClick, "ctr", ctr),
    ...group("Cash Book", Wallet, "cashbook", cashbook),
    ...group("HR", BriefcaseBusiness, "hr", hr),
  ];
  // People is the one place to add someone and set which modules they get, at which level.
  const admin = [
    // Enquiries: sent from the website's contact page.
    ...(isAdmin ? [{ to: "/admin/users", label: "People", icon: Users }, { to: "/admin/enquiries", label: "Enquiries", icon: Mail }, { to: "/admin/modules", label: "Modules", icon: Boxes }] : []),
    ...(isHubOwner(user) ? [{ to: "/admin/activity", label: "Activity log", icon: History }] : []),
  ];

  // Admin tools get their own tab at the end of the top bar (People | Modules | Activity log as its page tabs),
  // rather than hiding in the account menu.
  return [
    { items: [{ to: "/hub", label: "Home", icon: House, end: true }] },
    { label: "Modules", items: modules },
    ...(admin.length ? [{ items: [{ label: "Admin", icon: Settings2, items: admin }] }] : []),
  ];
}

export default AdminLayout;
