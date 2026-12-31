import { Navigate } from "react-router-dom";

import { useAuth } from "../context/authSessionContext";
import { canOpenContent } from "../utils/hubAccess";
import { SkeletonShell } from "./dash/Skeleton";

const OrderStaffRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <SkeletonShell label="Checking your sign-in" />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!["admin", "employee"].includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  // Staff without Content access land on the hub instead.
  if (!canOpenContent(user)) {
    return <Navigate to="/hub" replace />;
  }

  return children;
};

export default OrderStaffRoute;
