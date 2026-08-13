import api from "../lib/axios";

export const getUnderReviewLines = async () => {
  const response = await api.get("/api/expenses/lines/under-review");
  return response.data;
};

export const getMyClaims = async () => {
  const response = await api.get("/api/expenses/my-claims");
  return response.data;
};

export const getPendingClaimApprovals = async () => {
  const response = await api.get("/api/expenses/pending-approvals");
  return response.data;
};

export const getAllClaims = async () => {
  const response = await api.get("/api/expenses");
  return response.data;
};

export const getClaimDetails = async (id) => {
  const response = await api.get(`/api/expenses/${id}`);
  return response.data;
};

export const getClaimLines = async (id) => {
  const response = await api.get(`/api/expenses/${id}/lines`);
  return response.data;
};

export const createClaim = async (tripRequestId, data) => {
  const response = await api.post("/api/expenses", data, {
    params: { tripRequestId },
  });
  return response.data;
};

export const addClaimLine = async (claimId, data) => {
  const response = await api.post(`/api/expenses/${claimId}/lines`, data);
  return response.data;
};

export const submitClaimLine = async (claimId, lineId) => {
  const response = await api.post(`/api/expenses/${claimId}/lines/${lineId}/submit`);
  return response.data;
};

export const submitClaim = async (claimId) => {
  const response = await api.post(`/api/expenses/${claimId}/submit`);
  return response.data;
};

export const approveClaim = async (claimId, comments) => {
  const response = await api.post(
    `/api/expenses/${claimId}/approve`,
    null,
    { params: { comments } }
  );
  return response.data;
};

export const rejectClaim = async (claimId, comments) => {
  const response = await api.post(
    `/api/expenses/${claimId}/reject`,
    null,
    { params: { comments } }
  );
  return response.data;
};

export const complianceApproveClaim = async (claimId, comments) => {
  const response = await api.post(
    `/api/expenses/${claimId}/compliance-approve`,
    null,
    { params: { comments } }
  );
  return response.data;
};

export const complianceRejectClaim = async (claimId, comments) => {
  const response = await api.post(
    `/api/expenses/${claimId}/compliance-reject`,
    null,
    { params: { comments } }
  );
  return response.data;
};

export const reimburseClaim = async (
  claimId,
  data
) => {
  const response = await api.post(`/api/expenses/${claimId}/reimburse`, data);
  return response.data;
};

export const submitLineJustification = async (claimId, lineId, reason) => {
  const response = await api.post(
    `/api/expenses/${claimId}/lines/${lineId}/justify`,
    null,
    { params: { reason } }
  );
  return response.data;
};

export const complianceApproveLine = async (claimId, lineId, notes) => {
  const response = await api.post(
    `/api/expenses/${claimId}/lines/${lineId}/compliance-approve`,
    null,
    { params: { notes } }
  );
  return response.data;
};

export const complianceRejectLine = async (claimId, lineId, notes) => {
  const response = await api.post(
    `/api/expenses/${claimId}/lines/${lineId}/compliance-reject`,
    null,
    { params: { notes } }
  );
  return response.data;
};

// Document Receipt Upload
export const uploadReceipt = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  
  const response = await api.post("/api/documents/upload", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return {
    ...response.data,
    filePath: response.data.path || response.data.filePath || String(response.data.id || ""),
  };
};

export const getDocumentDetails = async (id) => {
  const response = await api.get(`/api/documents/${id}`);
  return response.data;
};

export const downloadDocument = async (idOrPath, filename) => {
  let response;
  const numId = Number(idOrPath);
  if (!isNaN(numId) && numId > 0 && !String(idOrPath).includes("/") && !String(idOrPath).includes("\\")) {
    response = await api.get(`/api/documents/${numId}`, { responseType: "blob" });
  } else {
    response = await api.get(`/api/documents/download-by-path`, {
      params: { path: String(idOrPath) },
      responseType: "blob",
    });
  }
  const contentType = response.headers["content-type"] || "application/pdf";
  const blob = new Blob([response.data], { type: contentType });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
};
