import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { DatabaseZap, Lock } from "lucide-react";
import { useAuth } from "../../context/authSessionContext";
import { hasModule } from "../../utils/hubAccess";
import useAsyncResource from "../../hooks/useAsyncResource";
import PageLoader from "../../components/PageLoader";
import { EmptyState } from "../../components/dash";
import tasksService from "./tasksService";
import { TasksContext, atLeast } from "./shared";
import "./tasks.css";

const MyDay = lazy(() => import("./MyDay"));
const TaskBoard = lazy(() => import("./TaskBoard"));
const TaskDetail = lazy(() => import("./TaskDetail"));
const TeamToday = lazy(() => import("./TeamToday"));
const Reports = lazy(() => import("./Reports"));
const MonthEnd = lazy(() => import("./MonthEnd"));
const TaskSettings = lazy(() => import("./TaskSettings"));

// Everything under /m/tasks. Loads who I am, the team and the settings once for every screen.
export default function TasksModule() {
  const { user, refreshUser } = useAuth();
  const allowed = hasModule(user, "tasks");
  // A page opened before Team Tasks was switched on (or before an admin ticked it) still holds
  // the old module list. Ask the server once before saying no.
  const [recheck, setRecheck] = useState(allowed ? "done" : "checking");
  const asked = useRef(false);
  useEffect(() => {
    // Once per visit: the refreshed account re-renders everything, and must not start another check.
    if (allowed || asked.current) return;
    asked.current = true;
    refreshUser().catch(() => null).finally(() => setRecheck("done"));
  }, [allowed, refreshUser]);
  const { pathname } = useLocation();
  const load = useCallback(() => tasksService.bootstrap(), []);
  const boot = useAsyncResource(load, { errorMessage: "Couldn't open Team Tasks." });
  const value = useMemo(() => {
    if (!boot.data) return null;
    const level = boot.data.me.level;
    return { ...boot.data, level, isLead: atLeast(level, "edit"), isManager: atLeast(level, "manage"), reload: boot.reload,
      setSchedule: (schedule) => boot.setData((current) => ({ ...current, schedule })) };
  }, [boot]);

  if (!allowed) {
    if (recheck === "checking") return <PageLoader />;
    return <div className="mx-auto max-w-[720px] py-10">
      <EmptyState icon={Lock} title="You don't have Team Tasks yet"
        description="Ask an admin to turn on Team Tasks for your account under Admin, Modules. Then open this page again."
        action={<Link to="/hub" className="dashboard-action dashboard-action--secondary">Go to Home</Link>} />
    </div>;
  }
  if (!value) {
    if (boot.loading) return <PageLoader />;
    return <div className="mx-auto max-w-[720px] py-10">
      <EmptyState icon={DatabaseZap} title="Team Tasks can't open right now" description={boot.error}
        action={<button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => boot.reload()}>Try again</button>} />
    </div>;
  }
  const lead = (element) => (value.isLead ? element : <Navigate to="/m/tasks" replace />);
  return <TasksContext.Provider value={value}>
    <div className="tk-module">
      <div key={pathname} className="hub-enter"><Suspense fallback={<PageLoader />}>
        <Routes>
          <Route index element={<MyDay />} />
          <Route path="board" element={<TaskBoard />} />
          <Route path="t/:id" element={<TaskDetail />} />
          <Route path="team" element={lead(<TeamToday />)} />
          <Route path="reports" element={<Reports />} />
          <Route path="month" element={<MonthEnd />} />
          <Route path="settings" element={lead(<TaskSettings />)} />
          <Route path="*" element={<Navigate to="/m/tasks" replace />} />
        </Routes>
      </Suspense></div>
    </div>
  </TasksContext.Provider>;
}
