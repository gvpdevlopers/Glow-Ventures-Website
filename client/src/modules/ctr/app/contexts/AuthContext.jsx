// src/contexts/AuthContext.jsx
import { createContext, useContext, useEffect, useState } from "react";
import API from "../services/api";
import { SkeletonPage } from "../../../../components/dash/Skeleton";

const AuthContext = createContext(null);

// Glow Hub signs people in. This asks the CTR module who the person is:
// { _id, fullName, role: "admin" | "employee", level: "view" | "edit" | "manage" }.
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    API.get("/me")
      .then((res) => { if (active) setUser(res.data.user); })
      .catch((err) => { if (active) setError(err?.response?.data?.message || "CTR Monitor is unavailable. Try again shortly."); });
    return () => { active = false; };
  }, []);

  if (error) return <div className="ctr-frame-message" role="alert">{error}</div>;
  if (!user) return <div className="ctr-frame-message"><SkeletonPage label="Loading CTR Monitor" /></div>;

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: true,
        isAdmin: user.role === "admin",
        isEmployee: user.role === "employee",
        canEdit: user.level !== "view",
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// The provider and its hook are intentionally kept together.
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
