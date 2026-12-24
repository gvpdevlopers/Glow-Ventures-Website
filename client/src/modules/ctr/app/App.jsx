// src/App.jsx
import { useEffect } from "react";
import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { BHW_ENABLED, REDDIT_CTR_ENABLED } from "./config/platforms";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import AdminDashboard from "./pages/admin/AdminDashboard";
import EmployeeDashboard from "./pages/employee/EmployeeDashboard";
import MyAccounts from "./pages/employee/MyAccounts";
import InstagramAccounts from "./pages/employee/InstagramAccounts";
import RedditAccounts from "./pages/employee/RedditAccounts";
import QuoraAccounts from "./pages/employee/QuoraAccounts";
import BhwAccounts from "./pages/employee/BhwAccounts";
import AddAccountsPage from "./components/AddAccountsPage";
import ListPage from "./components/ListPage";
import AdminInstagramAccounts from "./pages/admin/AdminInstagramAccounts";
import AdminRedditAccounts from "./pages/admin/AdminRedditAccounts";
import AdminQuoraAccounts from "./pages/admin/AdminQuoraAccounts";
import AdminBhwAccounts from "./pages/admin/AdminBhwAccounts";
import InstagramCTR from "./pages/admin/InstagramCTR";
import RedditCTR from "./pages/admin/RedditCTR";
import QuoraCTR from "./pages/admin/QuoraCTR";
import QuoraArchive from "./pages/QuoraArchive";
import BhwCTR from "./pages/admin/BhwCTR";

// Glow Hub has the sidebar, header and sign-in; this frame shows one screen.
// Managers get the admin screens, everyone else the employee ones.
const homeFor = (user) => (user?.role === "admin" ? "/admin" : "/employee");

function Home() {
  const { user } = useAuth();
  return <Navigate to={homeFor(user)} replace />;
}

// Tells Glow Hub which screen is showing, so its address bar, breadcrumb and
// sidebar follow links clicked inside the frame (see ../CtrModule.jsx).
function ReportPath() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (window.parent !== window) window.parent.postMessage({ type: "glow:ctr-path", path: pathname }, window.location.origin);
  }, [pathname]);
  return null;
}

function Area({ role }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />;
  // Each screen fades in when you move between them, as Glow Hub's pages do.
  return <div className="app-shell ctr-frame"><div className="app-main"><main className="app-content"><div key={pathname} className="ctr-enter"><Outlet /></div></main></div></div>;
}

function App() {
  return (
    <AuthProvider>
        <ReportPath />
        <Routes>
          <Route path="/" element={<Home />} />

          <Route
            path="/admin/*"
            element={<Area role="admin" />}
          >
            <Route index element={<AdminDashboard />} />
            <Route path="add-accounts" element={<AddAccountsPage />} />
            <Route path="instagram-ctr" element={<InstagramCTR />} />
            <Route path="reddit-ctr" element={REDDIT_CTR_ENABLED ? <RedditCTR /> : <Navigate to="/admin" replace />} />
            <Route path="quora-ctr" element={<QuoraCTR />} />
            <Route path="bhw-ctr" element={BHW_ENABLED ? <BhwCTR /> : <Navigate to="/admin" replace />} />
            <Route path="instagram" element={<AdminInstagramAccounts />} />
            <Route path="reddit" element={<AdminRedditAccounts />} />
            <Route path="quora" element={<AdminQuoraAccounts />} />
            <Route path="quora-archive" element={<QuoraArchive />} />
            <Route path="bhw" element={BHW_ENABLED ? <AdminBhwAccounts /> : <Navigate to="/admin" replace />} />
            <Route path="tasks" element={<ListPage kind="tasks" />} />
            <Route path="keywords" element={<ListPage kind="keywords" />} />
          </Route>

          <Route
            path="/employee/*"
            element={<Area role="employee" />}
          >
            <Route index element={<EmployeeDashboard />} />
            <Route path="accounts" element={<MyAccounts />} />
            <Route path="add-accounts" element={<AddAccountsPage />} />
            <Route path="instagram" element={<InstagramAccounts />} />
            <Route path="reddit" element={<RedditAccounts />} />
            <Route path="quora" element={<QuoraAccounts />} />
            <Route path="quora-archive" element={<QuoraArchive />} />
            <Route path="bhw" element={BHW_ENABLED ? <BhwAccounts /> : <Navigate to="/employee" replace />} />
            <Route path="tasks" element={<ListPage kind="tasks" />} />
            <Route path="keywords" element={<ListPage kind="keywords" />} />
          </Route>
          <Route path="*" element={<Home />} />
        </Routes>
    </AuthProvider>
  );
}

export default App;
