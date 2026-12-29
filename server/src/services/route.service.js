import crypto from 'crypto';
import TransportRoute from '../models/Route.model.js';
import TravelSchedule from '../models/TravelSchedule.model.js';
import Vehicle from '../models/Vehicle.model.js';
import Hotel from '../models/Hotel.model.js';
import Destination from '../models/Destination.model.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPagination, paginationMeta, escapeRegex } from '../validators/fleetCommon.js';

const shortCodePart = (text, fallback = 'LOC') => {
  const clean = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return (clean.slice(0, 3) || fallback).padEnd(3, 'X');
};

const buildRouteCode = async (origin, destination, serviceType, preferred) => {
  if (preferred && String(preferred).trim()) return String(preferred).trim().toUpperCase();
  const base =
    serviceType === 'local_sightseeing'
      ? `LS-${shortCodePart(origin)}`
      : `${shortCodePart(origin)}-${shortCodePart(destination)}`;
  for (let i = 0; i < 12; i++) {
    const candidate = i === 0 ? base : `${base}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
    if (candidate.length <= 20 && !(await TransportRoute.exists({ code: candidate }))) return candidate;
  }
  return `RT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
};

const assertOriginDestination = (origin, destination, serviceType) => {
  if (!origin || !destination) throw new ApiError(400, 'Origin and destination are required');
  if (serviceType !== 'local_sightseeing' && origin.trim().toLowerCase() === destination.trim().toLowerCase()) {
    throw new ApiError(400, 'Origin and destination must be different unless this is a local sightseeing route');
  }
};

const mapRouteDoc = (r) => ({ ...r, name: r.name || `${r.origin} to ${r.destination}` });

export const listRoutes = async (query, { admin = false } = {}) => {
  const { page, limit, skip } = buildPagination(query);
  const filter = {};
  if (!admin) filter.isActive = true;
  else if (query.isActive !== undefined) filter.isActive = query.isActive;

  if (query.serviceType) filter.serviceType = query.serviceType;
  if (query.origin) filter.origin = new RegExp(escapeRegex(query.origin), 'i');
  if (query.destination) filter.destination = new RegExp(escapeRegex(query.destination), 'i');
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: rx }, { code: rx }, { origin: rx }, { destination: rx }, { 'stops.name': rx }];
  }

  const [items, total, activeCount, allCount] = await Promise.all([
    TransportRoute.find(filter).sort({ isActive: -1, origin: 1, destination: 1 }).skip(skip).limit(limit).lean(),
    TransportRoute.countDocuments(filter),
    TransportRoute.countDocuments({ isActive: true }),
    TransportRoute.countDocuments({}),
  ]);

  const ids = items.map((r) => r._id);
  const scheduleCounts = ids.length
    ? await TravelSchedule.aggregate([{ $match: { route: { $in: ids } } }, { $group: { _id: '$route', count: { $sum: 1 } } }])
    : [];
  const countMap = new Map(scheduleCounts.map((s) => [String(s._id), s.count]));

  return {
    routes: items.map((r) => ({ ...mapRouteDoc(r), scheduleCount: countMap.get(String(r._id)) || 0 })),
    pagination: paginationMeta(page, limit, total),
    stats: admin ? { total: allCount, active: activeCount, inactive: allCount - activeCount } : undefined,
  };
};

export const getRouteById = async (id, { admin = false } = {}) => {
  const route = await TransportRoute.findById(id).lean();
  if (!route || (!route.isActive && !admin)) throw new ApiError(404, 'Route not found');
  return mapRouteDoc(route);
};

export const getRouteLocations = async () => {
  const [routes, hotelCities, destinations] = await Promise.all([
    TransportRoute.find({ isActive: true }).select('origin destination originType destinationType').lean(),
    Hotel.distinct('city', { isActive: true }),
    Destination.find({ isActive: true }).select('name').lean(),
  ]);

  const typeMap = new Map();
  const addLoc = (name, type) => {
    const clean = String(name || '').trim();
    if (!clean) return;
    if (!typeMap.has(clean)) typeMap.set(clean, new Set());
    typeMap.get(clean).add(type || 'city');
  };

  for (const r of routes) {
    addLoc(r.origin, r.originType);
    addLoc(r.destination, r.destinationType);
  }
  for (const c of hotelCities) addLoc(c, 'city');
  for (const d of destinations) addLoc(d.name, 'city');

  const locations = [...typeMap.entries()]
    .map(([name, types]) => ({ name, types: [...types] }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    locations,
    origins: [...new Set([...routes.map((r) => r.origin), ...hotelCities, ...destinations.map((d) => d.name)])]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b)),
    destinations: [...new Set([...routes.map((r) => r.destination), ...hotelCities, ...destinations.map((d) => d.name)])]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b)),
  };
};

export const createRoute = async (body) => {
  const serviceType = body.serviceType || 'intercity';
  assertOriginDestination(body.origin, body.destination, serviceType);
  const code = await buildRouteCode(body.origin, body.destination, serviceType, body.code);
  const dup = await TransportRoute.exists({ code });
  if (dup) throw new ApiError(409, `Route code "${code}" already exists`);

  const payload = {
    ...body,
    code,
    name: body.name && body.name.trim() ? body.name.trim() : `${body.origin.trim()} to ${body.destination.trim()}`,
  };
  const route = await TransportRoute.create(payload);
  return { ...route.toObject(), scheduleCount: 0 };
};

export const updateRoute = async (id, body) => {
  const route = await TransportRoute.findById(id);
  if (!route) throw new ApiError(404, 'Route not found');

  const nextOrigin = body.origin ?? route.origin;
  const nextDest = body.destination ?? route.destination;
  const nextServiceType = body.serviceType ?? route.serviceType;
  assertOriginDestination(nextOrigin, nextDest, nextServiceType);

  if (nextServiceType !== route.serviceType) {
    const linkedVehicleIds = await TravelSchedule.distinct('vehicle', { route: id });
    if (linkedVehicleIds.length) {
      const incompatible = await Vehicle.findOne({
        _id: { $in: linkedVehicleIds },
        serviceCategories: { $ne: nextServiceType },
      }).lean();
      if (incompatible) {
        throw new ApiError(
          409,
          `Cannot change service type: vehicle "${incompatible.name}" on this route is not configured for "${nextServiceType}"`
        );
      }
    }
  }

  if (body.code !== undefined && String(body.code).trim()) {
    const nextCode = String(body.code).trim().toUpperCase();
    if (nextCode !== route.code) {
      const dup = await TransportRoute.exists({ code: nextCode, _id: { $ne: id } });
      if (dup) throw new ApiError(409, `Route code "${nextCode}" already exists`);
      route.code = nextCode;
    }
  }

  const { code: _ignored, ...rest } = body;
  Object.assign(route, rest);
  route.origin = nextOrigin;
  route.destination = nextDest;
  route.serviceType = nextServiceType;
  if (!route.name || !route.name.trim()) route.name = `${nextOrigin} to ${nextDest}`;
  if (body.origin !== undefined || body.destination !== undefined) {
    if (!body.name) route.name = `${nextOrigin} to ${nextDest}`;
  }

  await route.save();

  await TravelSchedule.updateMany(
    { route: id },
    {
      $set: {
        routeName: route.name,
        origin: route.origin,
        destination: route.destination,
        serviceType: route.serviceType,
        distanceKm: route.distanceKm,
        estimatedDurationMinutes: route.estimatedDurationMinutes,
      },
    }
  );

  const scheduleCount = await TravelSchedule.countDocuments({ route: id });
  return { ...route.toObject(), scheduleCount };
};

export const deleteRoute = async (id) => {
  const route = await TransportRoute.findById(id);
  if (!route) throw new ApiError(404, 'Route not found');
  const linked = await TravelSchedule.countDocuments({ route: id });
  if (linked > 0) {
    throw new ApiError(409, `Cannot delete route "${route.name}": ${linked} schedule(s) use it. Remove or reassign the schedules first.`);
  }
  await route.deleteOne();
  return { deleted: true, id };
};
