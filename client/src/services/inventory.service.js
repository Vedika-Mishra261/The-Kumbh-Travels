import api from './api.js';

export const inventoryApi = {
  hotels: (params) => api.get('/hotels', { params }).then((r) => r.data.data),
  hotelBySlug: (slug) => api.get('/hotels/slug/' + slug).then((r) => r.data.data),
  checkRoomAvailability: (payload) => api.post('/hotels/availability', payload).then((r) => r.data.data),
  transports: (params) => api.get('/transports', { params }).then((r) => r.data.data),
  verifyTransport: (payload) => api.post('/transports/verify', payload).then((r) => r.data.data),

  adminListRooms: (params) => api.get('/rooms', { params: { ...params, admin: 'true' } }).then((r) => r.data.data),
  createHotel: (payload) => api.post('/hotels', payload).then((r) => r.data.data),
  updateHotel: (id, payload) => api.patch('/hotels/' + id, payload).then((r) => r.data.data),
  deleteHotel: (id) => api.delete('/hotels/' + id).then((r) => r.data),

  createRoom: (payload) => api.post('/rooms', payload).then((r) => r.data.data),
  updateRoom: (id, payload) => api.patch('/rooms/' + id, payload).then((r) => r.data.data),
  deleteRoom: (id) => api.delete('/rooms/' + id).then((r) => r.data),

  createTransport: (payload) => api.post('/transports', payload).then((r) => r.data.data),
  updateTransport: (id, payload) => api.patch('/transports/' + id, payload).then((r) => r.data.data),
  deleteTransport: (id) => api.delete('/transports/' + id).then((r) => r.data),
};

export const TRANSPORT_TYPE_LABELS = {
  bus: 'Bus Services',
  private_car: 'Private Cars',
  tempo_traveller: 'Tempo Travellers',
};
