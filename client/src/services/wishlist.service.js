import api from './api.js';

export const wishlistApi = {
  list: () => api.get('/wishlist').then((r) => r.data.data),
  ids: () => api.get('/wishlist/ids').then((r) => r.data.data.ids),
  add: (packageId) => api.post(`/wishlist/${packageId}`).then((r) => r.data.data),
  remove: (packageId) => api.delete(`/wishlist/${packageId}`).then((r) => r.data.data),
};
