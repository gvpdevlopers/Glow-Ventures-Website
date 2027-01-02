import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Inbox } from "lucide-react";
import { useAuth } from "../../context/authSessionContext";
import { hasModule } from "../../utils/hubAccess";
import { EmptyState } from "../../components/dash";
import { SkeletonPage } from "../../components/dash/Skeleton";
import "./etf.css";

const EmailAccounts = lazy(() => import("./EmailAccounts"));

// Everything under /m/etf. Step 1: the mailboxes and their Google connection.
export default function EtfModule() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const manager = hasModule(user, "etf", "manage");
  return <div key={pathname} className="hub-enter etf-module"><Suspense fallback={<SkeletonPage />}>
    <Routes>
      <Route index element={manager ? <Navigate to="/m/etf/accounts" replace /> : <NotYet />} />
      <Route path="accounts" element={manager ? <EmailAccounts /> : <Navigate to="/m/etf" replace />} />
      <Route path="*" element={<Navigate to="/m/etf" replace />} />
    </Routes>
  </Suspense></div>;
}

function NotYet() {
  return <div className="max-w-[720px] py-10">
    <h1 className="sr-only">ETF</h1>
    <EmptyState icon={Inbox} title="The replies inbox isn't open yet"
      description="The team's mailboxes are being connected. Client replies from every mailbox will show here once that's done." />
  </div>;
}
