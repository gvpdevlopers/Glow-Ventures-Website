import { Navigate } from "react-router-dom";

import { useAuth } from "../context/authSessionContext";
import PageLoader from "./PageLoader";

const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <PageLoader fullScreen label="Checking your sign-in" />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default AdminRoute;