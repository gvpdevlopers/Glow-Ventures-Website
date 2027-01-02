import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import AppToaster from "./components/AppToaster";
import ScrollToTop from "./components/ScrollToTop";
import ThemeRouteSync from "./components/ThemeRouteSync";

// Authentication

// Public Layout
import PublicLayout from "./layouts/PublicLayout";

// Client Pages

// Admin Pages
import NetworkStatus from "./components/NetworkStatus";
import OnlineOnlyRoute from "./components/OnlineOnlyRoute";

// Route Guards
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import OrderStaffRoute from "./components/OrderStaffRoute";
import HubRoute from "./components/HubRoute";
import PageLoader from "./components/PageLoader";
import { SkeletonShell } from "./components/dash/Skeleton";
import { DASHBOARD_PATH } from "./theme/hubTheme";

// Layouts


const Login = lazy(() => import("./pages/Login"));
const AcceptInvite = lazy(() => import("./pages/AcceptInvite"));
const HubHome = lazy(() => import("./pages/hub/HubHome"));
// Development only: the brand kit page is never part of a build.
const BrandKit = import.meta.env.DEV ? lazy(() => import("./pages/hub/BrandKit")) : null;
// While a page's code loads: the dashboard frame with grey shapes on dashboard addresses, the logo on the public site.
function RouteFallback() {
  return DASHBOARD_PATH.test(window.location.pathname) ? <SkeletonShell /> : <PageLoader fullScreen />;
}

// Sends an old SMM Support address to the same screen at /m/support.
function LegacySupportRedirect() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={`${pathname.replace(/^\/m\/relay/, "/m/support")}${search}${hash}`} replace />;
}

const AdminModules = lazy(() => import("./pages/hub/AdminModules"));
const AdminActivity = lazy(() => import("./pages/hub/AdminActivity"));
import ModuleGate from "./components/dash/ModuleGate";
const RankingModule = lazy(() => import("./modules/ranking/RankingModule"));
const CashbookModule = lazy(() => import("./modules/cashbook/CashbookModule"));
const SupportModule = lazy(() => import("./modules/relay/SupportModule"));
const CtrModule = lazy(() => import("./modules/ctr/CtrModule"));
const HrModule = lazy(() => import("./modules/hr/HrModule"));
const TasksModule = lazy(() => import("./modules/tasks/TasksModule"));
const EtfModule = lazy(() => import("./modules/etf/EtfModule"));
const MainHome = lazy(() => import("./pages/MainHome"));
const Services = lazy(() => import("./pages/Services"));
const About = lazy(() => import("./pages/About"));
const Work = lazy(() => import("./pages/Work"));
const WorkDetail = lazy(() => import("./pages/WorkDetail"));
const Contact = lazy(() => import("./pages/Contact"));
const CookiePolicy = lazy(() => import("./pages/legal/CookiePolicy"));
const PrivacyPolicy = lazy(() => import("./pages/legal/PrivacyPolicy"));
const TermsConditions = lazy(() => import("./pages/legal/TermsConditions"));
const RefundCancellation = lazy(() => import("./pages/legal/RefundCancellation"));
const HiringProcess = lazy(() => import("./pages/HiringProcess"));
const BillingAgreement = lazy(() => import("./pages/BillingAgreement"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const NewOrder = lazy(() => import("./pages/NewOrder"));
const OrderHistory = lazy(() => import("./pages/OrderHistory"));
const OrderDetails = lazy(() => import("./pages/OrderDetails"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminNewOrder = lazy(() => import("./pages/admin/AdminNewOrder"));
const AdminOrderDetails = lazy(() => import("./pages/admin/AdminOrderDetails"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminUserDetails = lazy(() => import("./pages/admin/AdminUserDetails"));
const AdminCreateUser = lazy(() => import("./pages/admin/AdminCreateUser"));
const CodManagement = lazy(() => import("./pages/admin/CodManagement"));
const AdminServices = lazy(() => import("./pages/admin/AdminServices"));
const AdminEditService = lazy(() => import("./pages/admin/AdminEditService"));
const AdminContactSubmissions = lazy(() => import("./pages/admin/AdminContactSubmissions"));
const AdminCoupons = lazy(() => import("./pages/admin/AdminCoupons"));
const AdminPackages = lazy(() => import("./pages/admin/AdminPackages"));
const DashboardLayout = lazy(() => import("./layouts/DashboardLayout"));
const AdminLayout = lazy(() => import("./layouts/AdminLayout"));
const EmployeeDashboard = lazy(() => import("./pages/EmployeeDashboard"));
const ServiceDetail = lazy(() => import("./pages/ServiceDetail"));

const App = () => {
  return (
    <>
      <ScrollToTop />
      <ThemeRouteSync />
      <AppToaster />
      <NetworkStatus />

      <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* =====================================================
            PUBLIC WEBSITE
        ====================================================== */}

        <Route element={<PublicLayout />}>
          <Route path="/" element={<MainHome />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/:serviceSlug" element={<ServiceDetail />} />
          <Route path="/work" element={<Work />} />
          <Route path="/work/:slug" element={<WorkDetail />} />
          <Route path="/contact" element={<Contact />} />

          <Route path="/cookie-policy" element={<CookiePolicy />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />

          <Route path="/terms-conditions" element={<TermsConditions />} />
          <Route path="/terms" element={<TermsConditions />} />

          <Route path="/refund-cancellation" element={<RefundCancellation />} />
          <Route path="/hiring-process" element={<HiringProcess />} />
          <Route path="/billing-agreement" element={<BillingAgreement />} />
        </Route>

        <Route element={<OnlineOnlyRoute />}>
          {/* AUTHENTICATION */}
          <Route path="/login" element={<Login />} />
          <Route path="/accept-invite" element={<AcceptInvite />} />

          {/* CLIENT AREA */}
          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/dashboard/new-order" element={<NewOrder />} />
            <Route path="/dashboard/orders" element={<OrderHistory />} />
            <Route path="/dashboard/orders/:id" element={<OrderDetails />} />
          </Route>

          {/* GLOW HUB HOME: admins and staff */}
          <Route
            element={
              <HubRoute>
                <AdminLayout />
              </HubRoute>
            }
          >
            <Route path="/hub" element={<HubHome />} />
            {BrandKit && <Route path="/hub/kit" element={<BrandKit />} />}
            <Route path="/m/ranking/*" element={<ModuleGate moduleKey="ranking" name="Rankings"><RankingModule /></ModuleGate>} />
            <Route path="/m/cashbook/*" element={<CashbookModule />} />
            <Route path="/m/support/*" element={<ModuleGate moduleKey="relay" name="SMM Support"><SupportModule /></ModuleGate>} />
            {/* Old SMM Support links (bookmarks, installed app) move to the new address. */}
            <Route path="/m/relay/*" element={<LegacySupportRedirect />} />
            <Route path="/m/ctr/*" element={<ModuleGate moduleKey="ctr" name="CTR Monitor"><CtrModule /></ModuleGate>} />
            <Route path="/m/hr/*" element={<ModuleGate moduleKey="hr" name="HR"><HrModule /></ModuleGate>} />
            <Route path="/m/tasks/*" element={<ModuleGate moduleKey="tasks" name="Tasks"><TasksModule /></ModuleGate>} />
            <Route path="/m/etf/*" element={<ModuleGate moduleKey="etf" name="ETF"><EtfModule /></ModuleGate>} />
          </Route>

          {/* EMPLOYEE ORDER OPERATIONS */}
          <Route
            element={
              <OrderStaffRoute>
                <AdminLayout />
              </OrderStaffRoute>
            }
          >
            <Route path="/staff" element={<EmployeeDashboard />} />
            <Route path="/staff/orders" element={<AdminOrders />} />
            <Route path="/staff/orders/:id" element={<AdminOrderDetails />} />
          </Route>

          {/* ADMIN AREA */}
          <Route
            element={
              <AdminRoute>
                <AdminLayout />
              </AdminRoute>
            }
          >
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/services" element={<AdminServices />} />
            <Route path="/admin/coupons" element={<AdminCoupons />} />
            <Route path="/admin/packages" element={<AdminPackages />} />
            <Route path="/admin/services/new" element={<AdminEditService />} />
            <Route
              path="/admin/services/:id/edit"
              element={<AdminEditService />}
            />
            <Route path="/admin/orders" element={<AdminOrders />} />
            <Route path="/admin/orders/new" element={<AdminNewOrder />} />
            <Route path="/admin/orders/:id" element={<AdminOrderDetails />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/users/new" element={<AdminCreateUser />} />
            <Route path="/admin/users/:id" element={<AdminUserDetails />} />
            <Route path="/admin/cod" element={<CodManagement />} />
            <Route path="/admin/modules" element={<AdminModules />} />
            <Route path="/admin/activity" element={<AdminActivity />} />
            <Route path="/admin/enquiries" element={<AdminContactSubmissions />} />
            {/* The old address from the content dashboard still opens Enquiries. */}
            <Route path="/admin/contact-submissions" element={<Navigate to="/admin/enquiries" replace />} />
          </Route>
        </Route>

        {/* FALLBACK */}

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </>
  );
};
export default App;
