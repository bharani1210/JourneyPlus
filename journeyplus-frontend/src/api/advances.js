import api from "../lib/axios";

export const getAdvances = async () => {
  const response = await api.get("/api/advances");
  return response.data;
};

export const getMyAdvances = async () => {
  const response = await api.get("/api/advances/my-advances");
  return response.data;
};

export const getPendingAdvanceApprovals = async () => {
  const response = await api.get("/api/advances/pending-approvals");
  return response.data;
};

export const getPendingDisbursements = async () => {
  const response = await api.get("/api/advances/pending-disbursements");
  return response.data;
};

export const getAdvanceDetails = async (id) => {
  const response = await api.get(`/api/advances/${id}`);
  return response.data;
};

export const getAdvanceSummary = async (id) => {
  const response = await api.get(`/api/advances/${id}/summary`);
  return response.data;
};

export const requestAdvance = async (data) => {
  const response = await api.post("/api/advances", data);
  return response.data;
};

export const updateAdvance = async (id, data) => {
  const response = await api.put(`/api/advances/${id}`, data);
  return response.data;
};

export const approveAdvance = async (id) => {
  const response = await api.post(`/api/advances/${id}/approve`);
  return response.data;
};

export const rejectAdvance = async (id, comments) => {
  const response = await api.post(
    `/api/advances/${id}/reject`,
    null,
    { params: { comments } }
  );
  return response.data;
};

export const disburseAdvance = async (id) => {
  const response = await api.post(`/api/advances/${id}/disburse`);
  return response.data;
};

export const forfeitAdvance = async (id) => {
  const response = await api.post(`/api/advances/${id}/forfeit`);
  return response.data;
};

// Settlements
export const getAdvanceSettlements = async (advanceId) => {
  const response = await api.get(`/api/advances/${advanceId}/settlements`);
  return response.data;
};

export const createSettlement = async (advanceId, data) => {
  const response = await api.post(`/api/advances/${advanceId}/settlements`, data);
  return response.data;
};

export const settleAdvance = async (id, data) => {
  const response = await api.post(`/api/advances/${id}/settle`, data);
  return response.data;
};

export const getSettlementDetails = async (id) => {
  const response = await api.get(`/api/settlements/${id}`);
  return response.data;
};

export const updateSettlement = async (id, data) => {
  const response = await api.put(`/api/settlements/${id}`, data);
  return response.data;
};
