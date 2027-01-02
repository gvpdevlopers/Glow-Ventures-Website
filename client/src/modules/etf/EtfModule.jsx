import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "../../context/authSessionContext";
import { hasModule } from "../../utils/hubAccess";
import { SkeletonPage } from "../../components/dash/Skeleton";
import "./etf.css";

const EmailAccounts = lazy(() => import("./EmailAccounts"));
const Replies = lazy(() => import("./Replies"));
const Thread = lazy(() => import("./Thread"));
const Reports = lazy(() => import("./Reports"));
const Templates = lazy(() => import("./Templates"));

// Everything under /m/etf: the Replies list, one conversation, and (managers) the mailboxes.
export default function EtfModule() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const manager = hasModule(user, "etf", "manage");
  const editor = hasModule(user, "etf", "edit");
  return <div key={pathname} className="hub-enter etf-module"><Suspense fallback={<SkeletonPage />}>
    <Routes>
      <Route index element={<Replies />} />
      <Route path="t/:id" element={<Thread />} />
      <Route path="reports" element={<Reports />} />
      <Route path="templates" element={editor ? <Templates /> : <Navigate to="/m/etf" replace />} />
      <Route path="accounts" element={manager ? <EmailAccounts /> : <Navigate to="/m/etf" replace />} />
      <Route path="*" element={<Navigate to="/m/etf" replace />} />
    </Routes>
  </Suspense></div>;
}

