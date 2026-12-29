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

export const BUS_TYPES = ['ac_seater_bus', 'non_ac_seater_bus', 'ac_sleeper_bus', 'non_ac_sleeper_bus'];
export const SLEEPER_BUS_TYPES = ['ac_sleeper_bus', 'non_ac_sleeper_bus'];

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

export const VEHICLE_SERVICE_CATEGORIES = ['intercity', 'airport_transfer', 'railway_transfer', 'local_sightseeing'];

export const SERVICE_CATEGORY_LABELS = {
  intercity: 'Intercity',
  airport_transfer: 'Airport Transfer',
  railway_transfer: 'Railway Station Transfer',
  local_sightseeing: 'Local Sightseeing',
};

export const PRICING_MODES = ['per_seat', 'full_vehicle'];
export const VEHICLE_AVAILABILITY_STATUSES = ['available', 'maintenance', 'out_of_service'];
export const DRIVER_STATUSES = ['available', 'on_trip', 'off_duty', 'suspended'];
export const LOCATION_TYPES = ['city', 'airport', 'railway_station', 'landmark'];
export const SEAT_STATUSES = ['available', 'held', 'booked', 'blocked'];
export const TRANSPORT_BOOKING_STATUSES = ['hold', 'payment_pending', 'confirmed', 'cancelled', 'refund_pending', 'refunded'];
export const PICKUP_TYPES = ['standard', 'airport_pickup', 'railway_station_pickup', 'local_sightseeing'];
export const GROUP_TYPES = ['individual', 'family', 'group'];

export const TURNAROUND_BUFFER_MINUTES = 30;
export const HOLD_TTL_MINUTES = 10;

export const isBusType = (type) => BUS_TYPES.includes(type);
export const isSleeperType = (type) => SLEEPER_BUS_TYPES.includes(type);
export const defaultPricingMode = (type) => (isBusType(type) ? 'per_seat' : 'full_vehicle');

export const defaultLayout = (type) => {
  if (isSleeperType(type)) return { left: 1, right: 2 };
  if (isBusType(type)) return { left: 2, right: 2 };
  return { left: 1, right: 1 };
};

export const timeToMinutes = (hhmm) => {
  const m = /^(\d{2}):(\d{2})$/.exec(String(hhmm || ''));
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
};

export const computeArrivalDayOffset = (departureTime, arrivalTime) => {
  const d = timeToMinutes(departureTime);
  const a = timeToMinutes(arrivalTime);
  if (Number.isNaN(d) || Number.isNaN(a)) return 0;
  return a <= d ? 1 : 0;
};

export const parseDayUTC = (input) => {
  if (input === null || input === undefined || input === '') return null;
  let d;
  if (typeof input === 'string') {
    const strict = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
    if (strict) {
      const y = Number(strict[1]);
      const m = Number(strict[2]);
      const day = Number(strict[3]);
      d = new Date(Date.UTC(y, m - 1, day));
      if (d.getUTCFullYear() !== y || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== day) return null;
      return d;
    }
    d = new Date(input);
  } else {
    d = new Date(input);
  }
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

export const todayUTC = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
};

export const formatDayKey = (input) => {
  const d = parseDayUTC(input);
  return d ? d.toISOString().slice(0, 10) : '';
};

export const normalizeDayList = (list) => {
  const map = new Map();
  for (const item of list || []) {
    const d = parseDayUTC(item);
    if (!d) return null;
    map.set(d.getTime(), d);
  }
  return [...map.values()].sort((a, b) => a.getTime() - b.getTime());
};
