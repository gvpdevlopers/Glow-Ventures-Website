import { Navigate } from "react-router-dom";
import { useAuth } from "../context/authSessionContext";

// Glow Hub screens are for the team: admins and staff. Clients keep their dashboard.
const HubRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f7f8] text-zinc-600">
        <div className="text-sm font-medium">Loading...</div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!["admin", "employee"].includes(user.role)) return <Navigate to="/dashboard" replace />;

  return children;
};

export default HubRoute;
