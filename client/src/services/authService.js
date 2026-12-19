import api from "./api";

const login = async (identifier, password) => {
  const response = await api.post("/auth/login", {
    identifier,
    password,
  });

  return response.data;
};

const getMe = async () => {
  const response = await api.get("/auth/me");

  return response.data;
};

const logout = async () => {
  const response = await api.post("/auth/logout");
  return response.data;
};

const checkInvite = async (token) => {
  const response = await api.get(`/auth/invite/${encodeURIComponent(token)}`);
  return response.data;
};

const acceptInvite = async (token, password) => {
  const response = await api.post("/auth/invite/accept", { token, password });
  return response.data;
};

const authService = {
  login,
  getMe,
  logout,
  checkInvite,
  acceptInvite,
};

export default authService;