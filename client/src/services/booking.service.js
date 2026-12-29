import api from './api.js';

export const BOOKING_STATUS_LABELS = {
  pending: 'Pending',
  payment_pending: 'Payment Pending',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  refund_pending: 'Refund Pending',
  refunded: 'Refunded',
};

export const BOOKING_STATUS_STYLES = {
  pending: 'bg-amber-100 text-amber-800',
  payment_pending: 'bg-orange-100 text-orange-800',
  confirmed: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-red-100 text-red-700',
  refund_pending: 'bg-purple-100 text-purple-800',
  refunded: 'bg-sky-100 text-sky-800',
};

export const bookingApi = {
  quote: (payload) => api.post('/bookings/quote', payload).then((r) => r.data.data.quote),
  create: (payload) => api.post('/bookings', payload).then((r) => r.data.data.booking),
  my: (params) => api.get('/bookings/my', { params }).then((r) => r.data.data),
  stats: () => api.get('/bookings/my/stats').then((r) => r.data.data),
  byId: (id) => api.get('/bookings/' + id).then((r) => r.data.data.booking),
  cancel: (id, reason) => api.post('/bookings/' + id + '/cancel', { reason }).then((r) => r.data),
  downloadInvoice: async (id, bookingId) => {
    try {
      const res = await api.get('/bookings/' + id + '/invoice', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `INV-${bookingId || id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 2000);
    } catch (err) {
      const msg = err.response?.data instanceof Blob
        ? 'Could not download invoice'
        : err.response?.data?.message || 'Could not download invoice';
      throw new Error(msg);
    }
  },
  adminAll: (params) => api.get('/bookings/admin/all', { params }).then((r) => r.data.data),
  adminUpdateStatus: (id, status, note) => api.patch('/bookings/admin/' + id + '/status', { status, note }).then((r) => r.data.data.booking),
};
