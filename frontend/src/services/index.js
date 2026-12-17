import api from './api';

export const authService = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  getMe: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (payload) => {
    const isFormData = payload instanceof FormData;
    return api
      .put('/auth/profile', payload, isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {})
      .then((r) => r.data);
  },
};

export const userService = {
  getAll: (params) => api.get('/users', { params }).then((r) => r.data),
  getById: (id) => api.get(`/users/${id}`).then((r) => r.data),
  update: (id, payload) => api.put(`/users/${id}`, payload).then((r) => r.data),
  remove: (id, permanent = false) =>
    api.delete(`/users/${id}`, { params: { permanent } }).then((r) => r.data),
};

export const workerService = {
  getAll: (params) => api.get('/workers', { params }).then((r) => r.data),
  create: (payload) => api.post('/workers', payload).then((r) => r.data),
  getById: (id) => api.get(`/workers/${id}`).then((r) => r.data),
  update: (id, payload) => api.put(`/workers/${id}`, payload).then((r) => r.data),
  getMyTasks: (params) => api.get('/workers/tasks', { params }).then((r) => r.data),
  updateLocation: (payload) => api.put('/workers/location', payload).then((r) => r.data),
  getLiveFleet: () => api.get('/workers/live-fleet').then((r) => r.data),
};

export const requestService = {
  create: (payload) => {
    const isFormData = payload instanceof FormData;
    return api
      .post('/requests', payload, isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {})
      .then((r) => r.data);
  },
  getAll: (params) => api.get('/requests', { params }).then((r) => r.data),
  getById: (id) => api.get(`/requests/${id}`).then((r) => r.data),
  update: (id, payload) => api.put(`/requests/${id}`, payload).then((r) => r.data),
  updateStatus: (id, payload) => api.put(`/requests/${id}/status`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/requests/${id}`).then((r) => r.data),
};

export const assignmentService = {
  create: (payload) => api.post('/assignments', payload).then((r) => r.data),
  getAll: (params) => api.get('/assignments', { params }).then((r) => r.data),
  getById: (id) => api.get(`/assignments/${id}`).then((r) => r.data),
  update: (id, payload) => api.put(`/assignments/${id}`, payload).then((r) => r.data),
};

export const collectionService = {
  create: (payload) => {
    const isFormData = payload instanceof FormData;
    return api
      .post('/collections', payload, isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {})
      .then((r) => r.data);
  },
  getAll: (params) => api.get('/collections', { params }).then((r) => r.data),
  getById: (id) => api.get(`/collections/${id}`).then((r) => r.data),
};

export const binService = {
  create: (payload) => api.post('/bins', payload).then((r) => r.data),
  getAll: (params) => api.get('/bins', { params }).then((r) => r.data),
  getById: (id) => api.get(`/bins/${id}`).then((r) => r.data),
  update: (id, payload) => api.put(`/bins/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/bins/${id}`).then((r) => r.data),
  simulate: (payload) => api.post('/bins/simulate', payload).then((r) => r.data),
};

export const analyticsService = {
  overview: (params) => api.get('/analytics/overview', { params }).then((r) => r.data),
  wasteCategories: (params) => api.get('/analytics/waste-categories', { params }).then((r) => r.data),
  monthly: (params) => api.get('/analytics/monthly', { params }).then((r) => r.data),
  areas: (params) => api.get('/analytics/areas', { params }).then((r) => r.data),
  workers: (params) => api.get('/analytics/workers', { params }).then((r) => r.data),
};

export const notificationService = {
  getAll: (params) => api.get('/notifications', { params }).then((r) => r.data),
  markRead: (id) => api.put(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.put('/notifications/read-all').then((r) => r.data),
};

export const chatService = {
  capabilities: () => api.get('/chat/capabilities').then((r) => r.data),
  sendMessage: (payload) => api.post('/chat', payload).then((r) => r.data),
};
