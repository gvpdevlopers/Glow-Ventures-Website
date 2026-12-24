import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../../context/authSessionContext";
import { hasModule } from "../../utils/hubAccess";
import PageLoader from "../../components/PageLoader";
import "./hr.css";

const HiringProcessEditor = lazy(() => import("./HiringProcessEditor"));
const BillingResponses = lazy(() => import("./BillingResponses"));
const BillingResponse = lazy(() => import("./BillingResponse"));
const BillingFormEditor = lazy(() => import("./BillingFormEditor"));

// Everything under /m/hr. Paths here are relative to that prefix.
export default function HrModule() {
  const { user } = useAuth();
  if (!hasModule(user, "hr")) return <Navigate to="/hub" replace />;
  return <div className="hr-module">
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route index element={<HiringProcessEditor />} />
        <Route path="billing" element={<BillingResponses />} />
        <Route path="billing/:id" element={<BillingResponse />} />
        <Route path="billing-form" element={<BillingFormEditor />} />
        <Route path="*" element={<Navigate to="/m/hr" replace />} />
      </Routes>
    </Suspense>
  </div>;
}
