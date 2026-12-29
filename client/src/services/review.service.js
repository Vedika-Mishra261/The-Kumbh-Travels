import api from './api.js';

export const reviewApi = {
  listByPackage: (packageId, params = {}) => api.get(`/reviews/package/${packageId}`, { params }).then((r) => r.data.data),
  eligibility: (packageId) => api.get(`/reviews/eligibility/${packageId}`).then((r) => r.data.data),
  create: (payload) => api.post('/reviews', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/reviews/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/reviews/${id}`).then((r) => r.data),
  toggleHelpful: (id) => api.post(`/reviews/${id}/helpful`).then((r) => r.data.data),
  adminAll: (params = {}) => api.get('/reviews/admin/all', { params }).then((r) => r.data.data),
  adminUpdate: (id, payload) => api.patch(`/reviews/admin/${id}`, payload).then((r) => r.data),
};
