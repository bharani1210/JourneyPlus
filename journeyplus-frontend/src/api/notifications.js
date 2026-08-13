import api from "../lib/axios";

export const getNotifications = async () => {
  const response = await api.get("/api/notifications");
  return response.data;
};

export const getUnreadNotifications = async () => {
  const response = await api.get("/api/notifications/unread");
  return response.data;
};

export const markNotificationRead = async (id) => {
  const response = await api.post(`/api/notifications/${id}/read`);
  return response.data;
};

export const dismissNotification = async (id) => {
  const response = await api.post(`/api/notifications/${id}/dismiss`);
  return response.data;
};
