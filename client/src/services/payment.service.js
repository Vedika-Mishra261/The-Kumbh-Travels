import api from './api.js';

export const paymentApi = {
  config: () => api.get('/payments/config').then((r) => r.data.data),
  createOrder: (bookingId) => api.post('/payments/orders', { bookingId }).then((r) => r.data.data),
  verify: (payload) => api.post('/payments/verify', payload).then((r) => r.data),
  failure: (payload) => api.post('/payments/failure', payload).then((r) => r.data),
  forBooking: (bookingId) => api.get('/payments/booking/' + bookingId).then((r) => r.data.data.payments),
  refund: (bookingId, amount, reason) => api.post('/payments/admin/refund', { bookingId, amount, reason }).then((r) => r.data),
};

let scriptPromise = null;
export const loadRazorpayScript = () => {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Razorpay Checkout failed to initialize')));
    script.onerror = () => { scriptPromise = null; reject(new Error('Could not load Razorpay Checkout. Check your internet connection.')); };
    document.body.appendChild(script);
  });
  return scriptPromise;
};

export const PAYMENT_STATUS_LABELS = {
  created: 'Order Created',
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refund_pending: 'Refund Pending',
  refunded: 'Refunded',
  cancelled: 'Cancelled',
};
