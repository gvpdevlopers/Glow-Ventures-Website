import "../styles/dashboard.css";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useState } from "react";
import {
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  ShoppingBag,
  Users,
  KeyRound,
  Layers3,
  MessageSquareText,
  TicketPercent,
  PackageOpen,
  LayoutGrid,
  Boxes,
  History,
  Wallet,
} from "lucide-react";
import { useAuth } from "../context/authSessionContext";
import { canOpenContent, hasModule, isHubOwner, moduleLevel } from "../utils/hubAccess";
import { pages as rankingPages } from "../modules/ranking/utils/navigation";
import { relayPages } from "../modules/relay/navigation";
import { ctrHash, ctrPages } from "../modules/ctr/navigation";
import { toast } from "sonner";

const AdminLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { user, logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      window.location.replace("/");
    } catch (error) {
      console.error("Logout failed:", error);
      toast.error(
        error.response?.data?.message ||
          "Unable to log out securely. Please try again.",
      );
    }
  };

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  const userInitial = user?.name?.charAt(0)?.toUpperCase() || "G";
  const isEmployee = user?.role === "employee";
  const dashboardPath = isEmployee ? "/staff" : "/admin";
  const ordersPath = isEmployee ? "/staff/orders" : "/admin/orders";
  const showContent = canOpenContent(user);
  const { pathname } = useLocation();
  const inRanking = pathname === "/m/ranking" || pathname.startsWith("/m/ranking/");
  // Module pages carry no title of their own, so the header names the module and page.
  const rankingPage = inRanking && [...rankingPages].sort((a, b) => b.path.length - a.path.length)
    .find((page) => pathname === page.path || pathname.startsWith(`${page.path}/`));
  const inCashbook = pathname === "/m/cashbook";
  const relayPage = relayPages.find((page) => pathname === page.path || pathname === `${page.path}/`);
  const ctrPage = ctrPages.find((page) => pathname === page.path || pathname === `${page.path}/`);
  const headerTitle = inRanking ? `Ranking${rankingPage ? ` · ${rankingPage.title}` : ""}`
    : inCashbook ? "Cash Book"
    : relayPage ? `Relay Desk · ${relayPage.title}`
    : ctrPage ? `CTR Monitor · ${ctrPage.title}` : "Glow Hub";
  const relayItems = relayPages.filter((page) => hasModule(user, "relay", page.level));
  const ctrItems = ctrPages.filter((page) => ctrHash(page, moduleLevel(user, "ctr")));
  const rankingItems = rankingPages.filter((page) => hasModule(user, "ranking", page.level || "view"));
  const isAdmin = user?.role === "admin";

  return (
    <div className="dashboard-ui min-h-screen bg-[#f7f7f8] text-zinc-900">
      {/* =====================================================
          MOBILE HEADER
      ====================================================== */}

      <header
  className="
    fixed left-0 right-0 top-0 z-50
          flex h-16 items-center justify-between
          border-b border-zinc-200/80
          bg-white/90
          px-5
          shadow-[0_1px_10px_rgba(0,0,0,0.03)]
          backdrop-blur-xl
          lg:hidden
        "
      >
        {/* Menu */}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="
            flex h-10 w-10
            items-center justify-center
            rounded-xl
            border border-zinc-200
            bg-white
            text-zinc-600
            transition-all duration-200
            hover:border-zinc-300
            hover:bg-zinc-50
            hover:text-zinc-900
            hover:shadow-sm
            active:scale-95
          "
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>

        {/* Mobile Title */}
        <div className="text-sm font-medium tracking-tight text-zinc-900">
          {headerTitle}
        </div>

        {/* User Menu */}
<AdminUserMenu
  user={user}
  userInitial={userInitial}
  onLogout={handleLogout}
/>
      </header>

      {/* =====================================================
          MOBILE OVERLAY
      ====================================================== */}

      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={closeSidebar}
          className="
            fixed inset-0 z-40
            bg-zinc-900/20
            backdrop-blur-[2px]
            animate-fade-up
            lg:hidden
          "
        />
      )}

      {/* =====================================================
          SIDEBAR
      ====================================================== */}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50
          flex w-[270px] flex-col
          border-r border-zinc-200
          bg-white
          shadow-[10px_0_40px_rgba(0,0,0,0.04)]
          transition-transform duration-300
          lg:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* =================================================
            SIDEBAR BRAND
        ================================================== */}

        <div
          className="
            flex h-20
            items-center justify-between
            border-b border-zinc-200
            px-6
          "
        >
          <div className="group flex items-center">
            <img
              src="/Logo.png"
              alt="Glow Ventures"
              className="
      h-auto
      w-[160px]
      object-contain
      transition-all
      duration-300
      ease-out
      group-hover:scale-[1.03]
      group-hover:opacity-90
    "
            />
          </div>

          {/* Mobile Close */}
          <button
            type="button"
            onClick={closeSidebar}
            className="
              flex h-9 w-9
              items-center justify-center
              rounded-lg
              text-zinc-400
              transition-all duration-200
              hover:bg-zinc-100
              hover:text-zinc-900
              lg:hidden
            "
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* =================================================
            NAVIGATION
        ================================================== */}

        <nav className="flex-1 overflow-y-auto px-4 py-6">
          <p
            className="
              mb-3 px-3
              text-[10px]
              font-medium
              uppercase
              tracking-[0.2em]
              text-zinc-400
            "
          >
            Glow Hub
          </p>

          <div className="mb-6 space-y-1">
            <AdminSidebarItem
              icon={LayoutGrid}
              label="Home"
              to="/hub"
              end
              onClick={closeSidebar}
            />

            {isAdmin && <AdminSidebarItem
              icon={Boxes}
              label="Modules"
              to="/admin/modules"
              onClick={closeSidebar}
            />}

            {isHubOwner(user) && <AdminSidebarItem
              icon={History}
              label="Activity log"
              to="/admin/activity"
              onClick={closeSidebar}
            />}
          </div>

          {rankingItems.length > 0 && <>
            <p className="mb-3 px-3 text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-400">Ranking</p>
            <div className="mb-6 space-y-1">
              {rankingItems.map((page) => <AdminSidebarItem
                key={page.path}
                icon={page.icon}
                label={page.title}
                to={page.path}
                end={page.path === "/m/ranking"}
                onClick={closeSidebar}
              />)}
            </div>
          </>}

          {relayItems.length > 0 && <>
            <p className="mb-3 px-3 text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-400">Relay Desk</p>
            <div className="mb-6 space-y-1">
              {relayItems.map((page) => <AdminSidebarItem
                key={page.path}
                icon={page.icon}
                label={page.title}
                to={page.path}
                end
                onClick={closeSidebar}
              />)}
            </div>
          </>}

          {ctrItems.length > 0 && <>
            <p className="mb-3 px-3 text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-400">CTR Monitor</p>
            <div className="mb-6 space-y-1">
              {ctrItems.map((page) => <AdminSidebarItem
                key={page.path}
                icon={page.icon}
                label={page.title}
                to={page.path}
                end
                onClick={closeSidebar}
              />)}
            </div>
          </>}

          {hasModule(user, "cashbook") && <>
            <p className="mb-3 px-3 text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-400">Cash Book</p>
            <div className="mb-6 space-y-1">
              <AdminSidebarItem icon={Wallet} label="Cash Book" to="/m/cashbook" onClick={closeSidebar} />
            </div>
          </>}

          {showContent && <>
          <p
            className="
              mb-3 px-3
              text-[10px]
              font-medium
              uppercase
              tracking-[0.2em]
              text-zinc-400
            "
          >
            {isEmployee ? "Content: orders" : "Content Manager"}
          </p>

          <div className="space-y-1">
            <AdminSidebarItem
              icon={LayoutDashboard}
              label="Dashboard"
              to={dashboardPath}
              end
              onClick={closeSidebar}
            />

            {!isEmployee && <AdminSidebarItem
  icon={Layers3}
  label="Services"
  to="/admin/services"
  onClick={closeSidebar}
/>}

            {!isEmployee && <AdminSidebarItem
              icon={TicketPercent}
              label="Coupons"
              to="/admin/coupons"
              onClick={closeSidebar}
            />}

            {!isEmployee && <AdminSidebarItem
              icon={PackageOpen}
              label="Packages"
              to="/admin/packages"
              onClick={closeSidebar}
            />}

            <AdminSidebarItem
              icon={ShoppingBag}
              label="Orders"
              to={ordersPath}
              onClick={closeSidebar}
            />

            {!isEmployee && <AdminSidebarItem
              icon={Users}
              label="Users"
              to="/admin/users"
              onClick={closeSidebar}
            />}

            {!isEmployee && <AdminSidebarItem
              icon={KeyRound}
              label="COD Payments"
              to="/admin/cod"
              onClick={closeSidebar}
            />}

            {!isEmployee && <AdminSidebarItem
              icon={MessageSquareText}
              label="Contact Submissions"
              to="/admin/contact-submissions"
              onClick={closeSidebar}
            />}
          </div>
          </>}
        </nav>

        {/* =================================================
            SIDEBAR FOOTER
        ================================================== */}

        <div className="border-t border-zinc-200 p-4">
          {/* User Card */}
          <div
            className="
              mb-3
              rounded-xl
              border border-zinc-200
              bg-zinc-50
              p-3
              transition-all duration-200
              hover:border-zinc-300
              hover:bg-white
              hover:shadow-sm
            "
          >
            <div className="flex items-center gap-3">
              <div
                className="
                  flex h-9 w-9
                  shrink-0
                  items-center justify-center
                  rounded-full
                  bg-zinc-900
                  text-sm font-semibold
                  text-white
                "
              >
                {userInitial}
              </div>

              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-900">
                  {user?.name || "Glow Ventures"}
                </p>

                <p className="truncate text-xs text-zinc-500">
                  {user?.email || user?.username || "Administrator"}
                </p>
              </div>
            </div>
          </div>

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            className="
              group
              flex w-full
              items-center gap-3
              rounded-xl
              px-3 py-3
              text-sm
              text-zinc-500
              transition-all duration-200
              hover:bg-red-50
              hover:text-red-600
            "
          >
            <LogOut
              size={18}
              strokeWidth={1.7}
              className="
                transition-transform
                duration-200
                group-hover:-translate-x-0.5
              "
            />

            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* =====================================================
          MAIN AREA
      ====================================================== */}

      <div className="min-h-screen lg:pl-[270px]">
        {/* =================================================
            DESKTOP HEADER
        ================================================== */}
<header
  className="
    relative z-50
    hidden h-20
            items-center justify-between
            border-b border-zinc-200/80
            bg-white/70
            px-8
            backdrop-blur-xl
            lg:flex
            xl:px-10
          "
        >
          {/* Page Title */}
          <div>
            <h1 className="text-lg font-medium tracking-tight text-zinc-900">
              {headerTitle}
            </h1>

            <p className="mt-1 text-xs text-zinc-500">
              {inRanking
                ? "Google and YouTube positions for India and the USA"
                : inCashbook
                ? "Office cash given, spent and left"
                : relayPage
                ? relayPage.subtitle
                : ctrPage
                ? ctrPage.subtitle
                : isEmployee
                ? "Your Glow Ventures tools in one place"
                : "Manage people, modules and Content in one place"}
            </p>
          </div>

          {/* User Menu */}
<AdminUserMenu
  user={user}
  userInitial={userInitial}
  onLogout={handleLogout}
/>
        </header>

        {/* =================================================
            PAGE CONTENT
        ================================================== */}

        <main
          className="
            page-enter
            px-5
            pb-10
            pt-24
            lg:px-8
            lg:pt-8
            xl:px-10
          "
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};

const AdminUserMenu = ({ user, userInitial, onLogout }) => {
  return (
    <div className="group relative z-[100]">
      {/* Avatar */}
      <button
        type="button"
        aria-label="Open account menu"
        className="button-action button-action--icon
          flex
          h-9 w-9
          cursor-pointer
          items-center
          justify-center
          rounded-full
          bg-zinc-900
          text-sm
          font-semibold
          text-white
          shadow-sm
          outline-none
          transition-all
          duration-200
          focus-visible:ring-2
          focus-visible:ring-zinc-400
          focus-visible:ring-offset-2
        "
      >
        {userInitial}
      </button>

      {/* Dropdown */}
      <div
        className="
          invisible
          absolute
          right-0
          top-full
          z-[9999]
          mt-2
          w-56
          translate-y-1
          rounded-xl
          border
          border-zinc-200
          bg-white
          p-2
          opacity-0
          shadow-[0_15px_45px_rgba(0,0,0,0.14)]
          transition-all
          duration-150
          group-hover:visible
          group-hover:translate-y-0
          group-hover:opacity-100
          group-focus-within:visible
          group-focus-within:translate-y-0
          group-focus-within:opacity-100
        "
      >
        {/* Email */}
        <div className="px-3 py-2">
          <p className="truncate text-xs font-medium text-zinc-700">
            {user?.email || user?.username || "Administrator"}
          </p>
        </div>

        <div className="my-1 h-px bg-zinc-100" />

        {/* Logout */}
        <button
          type="button"
          onClick={onLogout}
          className="
            flex
            w-full
            cursor-pointer
            items-center
            gap-2.5
            rounded-lg
            px-3
            py-2.5
            text-left
            text-sm
            text-zinc-600
            transition-all
            duration-200
            hover:bg-red-50
            hover:text-red-600
            active:scale-[0.98]
          "
        >
          <LogOut
            size={16}
            strokeWidth={1.8}
            className="shrink-0"
          />

          <span>Logout</span>
        </button>
      </div>
    </div>
  );
};

/* =========================================================
   ADMIN SIDEBAR ITEM
========================================================= */

const AdminSidebarItem = ({ icon: Icon, label, to, end, onClick }) => {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        `
        group
        flex
        items-center
        gap-3
        rounded-xl
        px-3
        py-3
        text-sm
        transition-all
        duration-200
        ${
          isActive
            ? "bg-zinc-900 text-white shadow-[0_8px_25px_rgba(0,0,0,0.10)]"
            : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
        }
        `
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            size={18}
            strokeWidth={1.7}
            className={`
              shrink-0
              transition-transform
              duration-200
              ${
                isActive
                  ? "text-white"
                  : "text-zinc-500 group-hover:text-zinc-900"
              }
              group-hover:scale-105
            `}
          />

          <span
            className={`
              transition-colors
              duration-200
              ${
                isActive
                  ? "text-white"
                  : "text-zinc-500 group-hover:text-zinc-900"
              }
            `}
          >
            {label}
          </span>
        </>
      )}
    </NavLink>
  );
};

export default AdminLayout;
