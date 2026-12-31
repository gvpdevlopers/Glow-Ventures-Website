import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "../../context/authSessionContext";
import { hasModule } from "../../utils/hubAccess";
import { SkeletonPage } from "../../components/dash/Skeleton";
import "./hr.css";
import "./hr-design.css";

const HiringPipeline = lazy(() => import("./HiringPipeline"));
const HiringProcessEditor = lazy(() => import("./HiringProcessEditor"));
const BillingResponses = lazy(() => import("./BillingResponses"));
const BillingResponse = lazy(() => import("./BillingResponse"));
const BillingFormEditor = lazy(() => import("./BillingFormEditor"));
const BillingFormPage = lazy(() => import("./BillingFormPage"));

// Everything under /m/hr. Paths here are relative to that prefix.
export default function HrModule() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!hasModule(user, "hr")) return <Navigate to="/hub" replace />;
  // Each screen fades in when you move between them, as the hub's own pages do.
  return <div className="hr-module">
    <div key={pathname} className="hub-enter"><Suspense fallback={<SkeletonPage />}>
      <Routes>
        <Route index element={<HiringPipeline />} />
        <Route path="careers-page" element={<HiringProcessEditor />} />
        <Route path="billing" element={<BillingResponses />} />
        <Route path="billing/:id" element={<BillingResponse />} />
        <Route path="billing-form" element={<BillingFormPage />} />
        <Route path="billing-form/edit" element={<BillingFormEditor />} />
        <Route path="*" element={<Navigate to="/m/hr" replace />} />
      </Routes>
    </Suspense></div>
  </div>;
}
