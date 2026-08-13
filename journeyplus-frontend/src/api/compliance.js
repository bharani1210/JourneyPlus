import api from "../lib/axios";

export const getExceptions = async (status) => {
  const response = await api.get("/api/compliance/exceptions", {
    params: { status },
  });
  return response.data;
};

export const resolveException = async (
  id,
  action,
  justification
) => {
  const response = await api.post(`/api/compliance/exceptions/${id}/resolve`, null, {
    params: { action, justification },
  });
  return response.data;
};

export const auditClaim = async (
  claimId,
  params
) => {
  const response = await api.post(`/api/compliance/claims/${claimId}/audit`, null, {
    params,
  });
  return response.data;
};

export const getComplianceAudits = async () => {
  const response = await api.get("/api/compliance/audits");
  return response.data;
};
