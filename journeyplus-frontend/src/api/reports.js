import api from "../lib/axios";

export const getReports = async () => {
  const response = await api.get("/api/reports");
  return response.data;
};

export const getReportsByType = async (type) => {
  const response = await api.get(`/api/reports/type/${type}`);
  return response.data;
};

export const generateReport = async (title, reportType) => {
  const response = await api.post("/api/reports", null, {
    params: { title, reportType },
  });
  return response.data;
};

export const generateMetricsReport = async (scope, scopeValue) => {
  const response = await api.post("/api/reports/metrics", null, {
    params: { scope, scopeValue },
  });
  return response.data;
};

export const getTopTravellers = async () => {
  const response = await api.get("/api/reports/top-travellers");
  return response.data;
};

export const getDashboardStats = async () => {
  const response = await api.get("/api/reports/dashboard-stats");
  return response.data;
};
