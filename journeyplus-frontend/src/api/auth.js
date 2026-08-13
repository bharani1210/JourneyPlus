import api from "../lib/axios";

export const registerUser = async (data) => {
  const response = await api.post("/api/auth/register", data);
  return response.data;
};

export const getPublicGrades = async () => {
  const response = await api.get("/api/grades");
  return response.data;
};
