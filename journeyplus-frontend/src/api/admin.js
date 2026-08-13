import api from "../lib/axios";

// User management
export const getUsers = async (params) => {
  const response = await api.get("/api/users", { params });
  return response.data;
};

export const createUserDirect = async (data) => {
  const response = await api.post("/api/users", data);
  return response.data;
};

export const updateUserProfile = async (id, data) => {
  const response = await api.put(`/api/users/${id}`, data);
  return response.data;
};

export const deactivateUser = async (id) => {
  const response = await api.delete(`/api/users/${id}`);
  return response.data;
};

export const setupDelegation = async (data) => {
  const response = await api.post("/api/users/delegate", data);
  return response.data;
};

export const getPendingUsers = async () => {
  const response = await api.get("/api/admin/pending");
  return response.data;
};

export const approveUser = async (id) => {
  const response = await api.post(`/api/admin/approve/${id}`);
  return response.data;
};

export const rejectUser = async (id) => {
  const response = await api.post(`/api/admin/reject/${id}`);
  return response.data;
};

export const getUserRole = async (id) => {
  const response = await api.get(`/api/admin/users/${id}/role`);
  return response.data;
};

export const updateUserRole = async (id, role) => {
  const response = await api.post(`/api/admin/users/${id}/role`, { role });
  return response.data;
};

// Grades
export const getGrades = async () => {
  const response = await api.get("/api/grades");
  return response.data;
};

export const getGradeDetails = async (id) => {
  const response = await api.get(`/api/grades/${id}`);
  return response.data;
};

export const createGrade = async (data) => {
  const response = await api.post("/api/grades", data);
  return response.data;
};

export const updateGrade = async (id, data) => {
  const response = await api.put(`/api/grades/${id}`, data);
  return response.data;
};

export const deleteGrade = async (id) => {
  const response = await api.delete(`/api/grades/${id}`);
  return response.data;
};

// City Tiers
export const getCityTiers = async () => {
  const response = await api.get("/api/city-tiers");
  return response.data;
};

export const getCityTierDetails = async (id) => {
  const response = await api.get(`/api/city-tiers/${id}`);
  return response.data;
};

export const createCityTier = async (data) => {
  const response = await api.post("/api/city-tiers", data);
  return response.data;
};

export const updateCityTier = async (id, data) => {
  const response = await api.put(`/api/city-tiers/${id}`, data);
  return response.data;
};

export const deleteCityTier = async (id) => {
  const response = await api.delete(`/api/city-tiers/${id}`);
  return response.data;
};

export const getCityCostDetails = async (cityName, country) => {
  const response = await api.get("/api/city-tiers/cost-details", {
    params: { cityName, country },
  });
  return response.data;
};

// Travel Policies
export const getTravelPolicies = async () => {
  const response = await api.get("/api/travel-policies");
  return response.data;
};

export const getTravelPolicyDetails = async (id) => {
  const response = await api.get(`/api/travel-policies/${id}`);
  return response.data;
};

export const createTravelPolicy = async (data) => {
  const response = await api.post("/api/travel-policies", data);
  return response.data;
};

export const updateTravelPolicy = async (id, data) => {
  const response = await api.put(`/api/travel-policies/${id}`, data);
  return response.data;
};

export const deleteTravelPolicy = async (id) => {
  const response = await api.delete(`/api/travel-policies/${id}`);
  return response.data;
};

export const activateTravelPolicy = async (id) => {
  const response = await api.post(`/api/travel-policies/${id}/activate`);
  return response.data;
};

// Grade is derived server-side from the authenticated employee; it is no longer supplied by the client.
export const searchTravelPolicy = async (travelType) => {
  const response = await api.get("/api/travel-policies/search", {
    params: { travelType },
  });
  return response.data;
};

export const calculateAllowance = async (
  travelType,
  cityName,
  country
) => {
  const response = await api.get("/api/travel-policies/calculate-allowance", {
    params: { travelType, cityName, country },
  });
  return response.data;
};

// Audit logs
export const getAuditLogs = async () => {
  const response = await api.get("/api/audit");
  return response.data;
};
