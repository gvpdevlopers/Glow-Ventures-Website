import { useCallback, useEffect, useState } from "react";
import authService from "../services/authService";

import { AuthContext } from "./authSessionContext";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(
    localStorage.getItem("content_dashboard_token")
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const clearSession = () => {
      localStorage.removeItem("content_dashboard_token");
      setToken(null);
      setUser(null);
    };

    window.addEventListener("content-dashboard:unauthorized", clearSession);

    const loadUser = async () => {
      try {
        const data = await authService.getMe();

        setUser(data.user);
      } catch (error) {
        // 401 just means nobody is signed in; anything else is worth reporting.
        if (error?.response?.status !== 401) console.error("Unable to restore the authenticated session:", error);
        clearSession();
      } finally {
        setLoading(false);
      }
    };

    loadUser();
    return () =>
      window.removeEventListener(
        "content-dashboard:unauthorized",
        clearSession,
      );
  }, []);

  const login = async (identifier, password) => {
    const data = await authService.login(identifier, password);

    localStorage.removeItem("content_dashboard_token");

    setToken(null);
    setUser(data.user);

    return data;
  };

  // Reads the signed-in person again, for example after an admin changes their modules.
  const refreshUser = useCallback(async () => {
    const data = await authService.getMe();
    setUser(data.user);
    return data.user;
  }, []);

  const logout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      if (error.response?.status !== 401) {
        throw error;
      }
    }

    localStorage.removeItem("content_dashboard_token");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
