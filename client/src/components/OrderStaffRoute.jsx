import { Navigate } from "react-router-dom";

import { useAuth } from "../context/authSessionContext";
import { canOpenContent } from "../utils/hubAccess";

const OrderStaffRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f7f8] text-zinc-600">
        <div className="text-sm font-medium">Loading...</div>
      </div>
    );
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
