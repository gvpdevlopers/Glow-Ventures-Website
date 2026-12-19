import api from "./api";

const createUser = async (userData) => {
  const response = await api.post("/users", userData);
  return response.data;
};

const getUsers = async () => {
  const response = await api.get("/users");
  return response.data;
};

const getUserById = async (userId) => {
  const response = await api.get(`/users/${userId}`);
  return response.data;
};

const updateUserStatus = async (userId, isActive) => {
  const response = await api.patch(`/users/${userId}/status`, {
    isActive,
  });

  return response.data;
};

const deleteUser = async (userId) => {
  const response = await api.delete(`/users/${userId}`);
  return response.data;
};

const resetUserPassword = async (userId, password) => {
  const response = await api.patch(`/users/${userId}/password`, { password });
  return response.data;
};

const getUserOrders = async (userId) => {
  const response = await api.get(`/users/${userId}/orders`);
  return response.data;
};

const updatePaymentPermissions = async (userId, allowMonthEndPayment) => {
  const response = await api.patch(`/users/${userId}/payment-permissions`, { allowMonthEndPayment });
  return response.data;
};

const updateServiceAccess = async (userId, serviceAccess) => {
  const response = await api.patch(`/users/${userId}/service-access`, { serviceAccess });
  return response.data;
};

const updateModules = async (userId, modules) => {
  const response = await api.patch(`/users/${userId}/modules`, { modules });
  return response.data;
};

const updateOwner = async (userId, isOwner) => {
  const response = await api.patch(`/users/${userId}/owner`, { isOwner });
  return response.data;
};

const createInvite = async (userId) => {
  const response = await api.post(`/users/${userId}/invite`);
  return response.data;
};

const adminUserService = {
  updateModules,
  updateOwner,
  createInvite,
  updateServiceAccess,
  updatePaymentPermissions,
  createUser,
  getUsers,
  getUserById,
  updateUserStatus,
  deleteUser,
  resetUserPassword,
  getUserOrders,
};

export default adminUserService;