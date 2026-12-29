import api from './api.js';

export const catalogApi = {
  packages: (params) => api.get('/packages', { params }).then((r) => r.data.data),
  packageBySlug: (slug) => api.get('/packages/slug/' + slug).then((r) => r.data.data),
  packageById: (id) => api.get('/packages/' + id).then((r) => r.data.data),
  destinations: () => api.get('/destinations').then((r) => r.data.data),
  adminList: (params) => api.get('/packages', { params: { ...params, admin: 'true' } }).then((r) => r.data.data),
  create: (payload) => api.post('/packages', payload).then((r) => r.data.data),
  update: (id, payload) => api.patch('/packages/' + id, payload).then((r) => r.data.data),
  remove: (id) => api.delete('/packages/' + id).then((r) => r.data),
};

export const CATEGORY_LABELS = {
  budget: 'Budget Packages',
  premium: 'Premium Packages',
  family: 'Family Packages',
  group: 'Group Tours',
  vip: 'VIP Accommodation',
  spiritual: 'Spiritual Tours',
  custom: 'Custom Travel Packages',
};
