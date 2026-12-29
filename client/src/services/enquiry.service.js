import api from './api.js';

export const ENQUIRY_STATUS_LABELS = {
  new: 'New',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const ENQUIRY_STATUS_STYLES = {
  new: 'bg-amber-100 text-amber-800',
  in_progress: 'bg-sky-100 text-sky-800',
  resolved: 'bg-emerald-100 text-emerald-800',
  closed: 'bg-navy/10 text-navy',
};

export const enquiryApi = {
  submit: (payload) => api.post('/enquiries', payload).then((r) => r.data),
  track: (referenceId, email) => api.get('/enquiries/track', { params: { referenceId, email } }).then((r) => r.data.data.enquiry),
  my: () => api.get('/enquiries/my').then((r) => r.data.data.enquiries),
  adminAll: (params = {}) => api.get('/enquiries/admin/all', { params }).then((r) => r.data.data),
  adminUpdate: (id, payload) => api.patch(`/enquiries/admin/${id}`, payload).then((r) => r.data),
};
