import api from "../lib/axios";

export const getTrips = async () => {
  const response = await api.get("/api/trips");
  return response.data;
};

export const getMyTrips = async () => {
  const response = await api.get("/api/trips/my-trips");
  return response.data;
};

export const getPendingTripApprovals = async () => {
  const response = await api.get("/api/trips/pending-approvals");
  return response.data;
};

export const getApprovers = async () => {
  const response = await api.get("/api/trips/approvers");
  return response.data;
};

export const getTripDetails = async (id) => {
  const response = await api.get(`/api/trips/${id}`);
  return response.data;
};

export const getTripSummary = async (id) => {
  const response = await api.get(`/api/trips/${id}/summary`);
  return response.data;
};

export const createTrip = async (data) => {
  const response = await api.post("/api/trips", data);
  return response.data;
};

export const updateTrip = async (id, data) => {
  const response = await api.put(`/api/trips/${id}`, data);
  return response.data;
};

export const submitTrip = async (id) => {
  const response = await api.post(`/api/trips/${id}/submit`);
  return response.data;
};

export const approveTrip = async (id, comments) => {
  const response = await api.post(
    `/api/trips/${id}/approve`,
    null,
    { params: { comments } }
  );
  return response.data;
};

export const rejectTrip = async (id, comments) => {
  const response = await api.post(
    `/api/trips/${id}/reject`,
    null,
    { params: { comments } }
  );
  return response.data;
};

export const completeTrip = async (id) => {
  const response = await api.post(`/api/trips/${id}/complete`);
  return response.data;
};

export const cancelTrip = async (id) => {
  const response = await api.post(`/api/trips/${id}/cancel`);
  return response.data;
};

// Itinerary Legs
export const getItineraryLegs = async (tripId) => {
  const response = await api.get(`/api/trips/${tripId}/itinerary`);
  return response.data;
};

export const addItineraryLeg = async (tripId, data) => {
  const response = await api.post(`/api/trips/${tripId}/itinerary`, data);
  return response.data;
};

export const updateItineraryLeg = async (legId, data) => {
  const response = await api.put(`/api/itinerary/${legId}`, data);
  return response.data;
};

export const deleteItineraryLeg = async (legId) => {
  const response = await api.delete(`/api/itinerary/${legId}`);
  return response.data;
};

export const bookItineraryLeg = async (
  tripId,
  legId,
  data
) => {
  const response = await api.post(`/api/trips/${tripId}/legs/${legId}/book`, data);
  return response.data;
};

// Visa Requirements
export const getVisaRequirements = async (tripId) => {
  const response = await api.get(`/api/trips/${tripId}/visa`);
  return response.data;
};

export const addVisaRequirement = async (tripId, data) => {
  const response = await api.post(`/api/trips/${tripId}/visa`, data);
  return response.data;
};

export const updateVisaRequirement = async (visaId, data) => {
  const response = await api.put(`/api/visa/${visaId}`, data);
  return response.data;
};

export const updateVisaOnTrip = async (
  tripId,
  visaId,
  data
) => {
  const response = await api.post(`/api/trips/${tripId}/visas/${visaId}`, data);
  return response.data;
};

export const getTravelDeskStats = async () => {
  const response = await api.get("/api/trips/traveldesk/stats");
  return response.data;
};
