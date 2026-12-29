import api from './api.js';

export const VEHICLE_TYPES = [
  'ac_seater_bus',
  'non_ac_seater_bus',
  'ac_sleeper_bus',
  'non_ac_sleeper_bus',
  'sedan',
  'suv',
  'innova',
  'tempo_traveller',
];

export const VEHICLE_TYPE_LABELS = {
  ac_seater_bus: 'AC Seater Bus',
  non_ac_seater_bus: 'Non-AC Seater Bus',
  ac_sleeper_bus: 'AC Sleeper Bus',
  non_ac_sleeper_bus: 'Non-AC Sleeper Bus',
  sedan: 'Sedan',
  suv: 'SUV',
  innova: 'Innova',
  tempo_traveller: 'Tempo Traveller',
};

export const SERVICE_CATEGORIES = ['intercity', 'airport_transfer', 'railway_transfer', 'local_sightseeing'];

export const SERVICE_CATEGORY_LABELS = {
  intercity: 'Intercity',
  airport_transfer: 'Airport Transfer',
  railway_transfer: 'Railway Station Transfer',
  local_sightseeing: 'Local Sightseeing',
};

export const LOCATION_TYPES = [
  ['city', 'City'],
  ['airport', 'Airport'],
  ['railway_station', 'Railway Station'],
  ['landmark', 'Landmark'],
];

export const PRICING_MODE_LABELS = {
  per_seat: 'Per Seat',
  full_vehicle: 'Full Vehicle',
};

export const AVAILABILITY_STATUS_LABELS = {
  available: 'Available',
  maintenance: 'Under Maintenance',
  out_of_service: 'Out of Service',
};

export const DRIVER_STATUS_LABELS = {
  available: 'Available',
  on_trip: 'On Trip',
  off_duty: 'Off Duty',
  suspended: 'Suspended',
};

export const TRANSPORT_BOOKING_STATUS_LABELS = {
  hold: 'On Hold',
  payment_pending: 'Payment Pending',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  refund_pending: 'Refund Pending',
  refunded: 'Refunded',
};

const cleanParams = (params = {}) => {
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '' || v === 'all') continue;
    out[k] = v;
  }
  return out;
};

const multipartConfig = {
  transformRequest: (data, headers) => {
    if (headers && typeof headers.delete === 'function') headers.delete('Content-Type');
    else if (headers) delete headers['Content-Type'];
    return data;
  },
};

const unwrap = (promise) => promise.then((r) => r.data.data);

export const formatApiError = (err) => {
  const data = err?.response?.data;
  if (Array.isArray(data?.details) && data.details.length) {
    const lines = data.details.slice(0, 4).map((d) => (d.path ? `${d.path}: ${d.message}` : d.message));
    return `${data.message || 'Validation failed'} — ${lines.join(' | ')}`;
  }
  if (data?.details?.conflicts?.length) {
    return `${data.message || 'Action rejected'} (${data.details.conflicts.map((c) => `${c.seatNumber || c.date}: ${c.status || c.reason || ''}`).join(', ')})`;
  }
  return data?.message || err?.message || 'Something went wrong';
};

export const fleetApi = {
  operators: {
    list: (params = {}) => unwrap(api.get('/operators', { params: cleanParams(params) })),
    get: (id) => unwrap(api.get(`/operators/${id}`)),
    create: (body) => unwrap(api.post('/operators', body)),
    update: (id, body) => unwrap(api.patch(`/operators/${id}`, body)),
    remove: (id) => unwrap(api.delete(`/operators/${id}`)),
  },
  drivers: {
    list: (params = {}) => unwrap(api.get('/drivers', { params: cleanParams(params) })),
    get: (id) => unwrap(api.get(`/drivers/${id}`)),
    create: (body) => unwrap(api.post('/drivers', body)),
    update: (id, body) => unwrap(api.patch(`/drivers/${id}`, body)),
    remove: (id) => unwrap(api.delete(`/drivers/${id}`)),
  },
  vehicles: {
    listPublic: (params = {}) => unwrap(api.get('/vehicles', { params: cleanParams(params) })),
    listAdmin: (params = {}) => unwrap(api.get('/vehicles/admin/all', { params: cleanParams(params) })),
    get: (id) => unwrap(api.get(`/vehicles/${id}`)),
    create: (body) => unwrap(api.post('/vehicles', body)),
    update: (id, body) => unwrap(api.patch(`/vehicles/${id}`, body)),
    setAvailability: (id, availabilityStatus, note) =>
      unwrap(api.patch(`/vehicles/${id}/availability`, { availabilityStatus, note })),
    remove: (id) => unwrap(api.delete(`/vehicles/${id}`)),
    uploadImages: (id, files) => {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('images', f));
      return unwrap(api.post(`/vehicles/${id}/images`, fd, multipartConfig));
    },
    removeImage: (id, url) => unwrap(api.delete(`/vehicles/${id}/images`, { data: { url } })),
  },
  routes: {
    list: (params = {}) => unwrap(api.get('/routes', { params: cleanParams(params) })),
    listAdmin: (params = {}) => unwrap(api.get('/routes/admin/all', { params: cleanParams(params) })),
    locations: () => unwrap(api.get('/routes/locations')),
    get: (id) => unwrap(api.get(`/routes/${id}`)),
    create: (body) => unwrap(api.post('/routes', body)),
    update: (id, body) => unwrap(api.patch(`/routes/${id}`, body)),
    remove: (id) => unwrap(api.delete(`/routes/${id}`)),
  },
  schedules: {
    listPublic: (params = {}) => unwrap(api.get('/schedules', { params: cleanParams(params) })),
    listAdmin: (params = {}) => unwrap(api.get('/schedules/admin/all', { params: cleanParams(params) })),
    get: (id) => unwrap(api.get(`/schedules/${id}`)),
    seats: (id, date) => unwrap(api.get(`/schedules/${id}/seats`, { params: { date } })),
    create: (body) => unwrap(api.post('/schedules', body)),
    update: (id, body) => unwrap(api.patch(`/schedules/${id}`, body)),
    remove: (id) => unwrap(api.delete(`/schedules/${id}`)),
  },
  seatInventory: {
    list: (params = {}) => unwrap(api.get('/seat-inventory', { params: cleanParams(params) })),
    get: (id) => unwrap(api.get(`/seat-inventory/${id}`)),
    sync: (scheduleId) => unwrap(api.post('/seat-inventory/sync', { scheduleId })),
    updateSeats: (id, seatNumbers, action) => unwrap(api.patch(`/seat-inventory/${id}/seats`, { seatNumbers, action })),
  },
  transportBookings: {
    adminAll: (params = {}) => unwrap(api.get('/transport-bookings/admin/all', { params: cleanParams(params) })),
    my: (params = {}) => unwrap(api.get('/transport-bookings/my', { params: cleanParams(params) })),
  },
  uploads: {
    uploadImages: (files) => {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('images', f));
      return unwrap(api.post('/uploads/images', fd, multipartConfig));
    },
    removeImage: (url) => unwrap(api.delete('/uploads/images', { data: { url } })),
  },
};
