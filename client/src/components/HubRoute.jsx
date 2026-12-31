import { Navigate } from "react-router-dom";
import { useAuth } from "../context/authSessionContext";
import { SkeletonShell } from "./dash/Skeleton";

// Glow Hub screens are for the team: admins and staff. Clients keep their dashboard.
const HubRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <SkeletonShell label="Checking your sign-in" />;
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!["admin", "employee"].includes(user.role)) return <Navigate to="/dashboard" replace />;

  return children;
};

export default HubRoute;
