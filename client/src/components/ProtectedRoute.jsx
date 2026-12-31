import { Navigate } from "react-router-dom";

import { useAuth } from "../context/authSessionContext";
import { SkeletonShell } from "./dash/Skeleton";

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <SkeletonShell label="Checking your sign-in" />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

export default ProtectedRoute;