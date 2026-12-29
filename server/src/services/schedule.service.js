import TravelSchedule from '../models/TravelSchedule.model.js';
import Vehicle from '../models/Vehicle.model.js';
import TransportRoute from '../models/Route.model.js';
import Driver from '../models/Driver.model.js';
import TransportOperator from '../models/TransportOperator.model.js';
import SeatInventory from '../models/SeatInventory.model.js';
import TransportBooking from '../models/TransportBooking.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
  PRICING_MODES,
  defaultPricingMode,
  computeArrivalDayOffset,
  timeToMinutes,
  normalizeDayList,
  parseDayUTC,
  formatDayKey,
  todayUTC,
  TURNAROUND_BUFFER_MINUTES,
} from './fleet.constants.js';
import {
  syncScheduleInventories,
  assertCanPruneScheduleDates,
  effectiveSeatStatus,
  summarizeMappedSeats,
  releaseExpiredHolds,
} from './seatInventory.service.js';
import { buildPagination, paginationMeta, escapeRegex } from '../validators/fleetCommon.js';

const DEPARTURE_WINDOWS = {
  morning: { $gte: '05:00', $lte: '11:59' },
  afternoon: { $gte: '12:00', $lte: '16:59' },
  evening: { $gte: '17:00', $lte: '20:59' },
};

const normalizeAndCheckDates = (input, { enforceFuture = true } = {}) => {
  const days = normalizeDayList(input);
  if (!days || days.length === 0) throw new ApiError(400, 'Select at least one departure date (YYYY-MM-DD)');
  if (days.length > 120) throw new ApiError(400, 'A schedule can have at most 120 departure dates');
  if (enforceFuture) {
    const today = todayUTC().getTime();
    const past = days.find((d) => d.getTime() < today);
    if (past) throw new ApiError(400, `Departure date ${formatDayKey(past)} cannot be in the past`);
  }
  return days;
};

const resolvePricing = ({ pricingMode, pricePerSeat, fullVehiclePrice }, vehicle, route) => {
  const mode = pricingMode || vehicle.pricingMode || defaultPricingMode(vehicle.type);
  if (!PRICING_MODES.includes(mode)) throw new ApiError(400, 'Invalid pricing mode');
  const seatPrice =
    pricePerSeat !== undefined && pricePerSeat !== null
      ? Number(pricePerSeat)
      : Number(route.basePricePerSeat) > 0
        ? Number(route.basePricePerSeat)
        : Number(vehicle.basePricePerSeat || 0);
  const vehiclePrice =
    fullVehiclePrice !== undefined && fullVehiclePrice !== null
      ? Number(fullVehiclePrice)
      : Number(route.baseFullVehiclePrice) > 0
        ? Number(route.baseFullVehiclePrice)
        : Number(vehicle.fullVehiclePrice || 0);

  const pSeat = Math.round(seatPrice);
  const pFull = Math.round(vehiclePrice);
  if (mode === 'per_seat' && pSeat <= 0) {
    throw new ApiError(400, 'pricePerSeat must be greater than 0 for per-seat schedules');
  }
  if (mode === 'full_vehicle' && pFull <= 0) {
    throw new ApiError(400, 'fullVehiclePrice must be greater than 0 for full-vehicle schedules');
  }
  return { pricingMode: mode, pricePerSeat: pSeat, fullVehiclePrice: pFull };
};

export const assertNoScheduleConflicts = async ({
  vehicleId,
  driverId,
  dates,
  departureTime,
  arrivalTime,
  arrivalDayOffset,
  excludeId,
}) => {
  if (!vehicleId) return;
  const expanded = new Map();
  for (const d of dates) {
    for (const delta of [-1, 0, 1]) {
      const nd = new Date(d.getTime() + delta * 86400000);
      expanded.set(nd.getTime(), nd);
    }
  }

  const filter = {
    isActive: true,
    availableDates: { $in: [...expanded.values()] },
    $or: [{ vehicle: vehicleId }, ...(driverId ? [{ driver: driverId }] : [])],
  };
  if (excludeId) filter._id = { $ne: excludeId };

  const candidates = await TravelSchedule.find(filter)
    .select('vehicle driver availableDates departureTime arrivalTime arrivalDayOffset')
    .lean();

  const depMin = timeToMinutes(departureTime);
  const arrMin = timeToMinutes(arrivalTime);
  const candDuration = arrivalDayOffset * 1440 + (arrMin - depMin);

  for (const c of candidates) {
    const sameVehicle = String(c.vehicle) === String(vehicleId);
    const sameDriver = Boolean(driverId && c.driver && String(c.driver) === String(driverId));
    if (!sameVehicle && !sameDriver) continue;
    const cDep = timeToMinutes(c.departureTime);
    const cDur = (c.arrivalDayOffset || 0) * 1440 + (timeToMinutes(c.arrivalTime) - cDep);

    for (const d1 of dates) {
      for (const rawD2 of c.availableDates) {
        const d2 = new Date(rawD2);
        const s1 = d1.getTime() / 60000 + depMin;
        const e1 = s1 + candDuration;
        const s2 = d2.getTime() / 60000 + cDep;
        const e2 = s2 + cDur;
        if (s1 < e2 + TURNAROUND_BUFFER_MINUTES && s2 < e1 + TURNAROUND_BUFFER_MINUTES) {
          const typeLabel = sameVehicle && sameDriver ? 'vehicle and driver' : sameVehicle ? 'vehicle' : 'driver';
          throw new ApiError(
            409,
            `Schedule conflict on ${formatDayKey(d1)} for the same ${typeLabel}: ${departureTime}–${arrivalTime}${arrivalDayOffset ? ' (+1 day)' : ''} overlaps existing trip ${c.departureTime}–${c.arrivalTime}${c.arrivalDayOffset ? ' (+1 day)' : ''} (${TURNAROUND_BUFFER_MINUTES}-minute turnaround buffer enforced)`,
            {
              date: formatDayKey(d1),
              conflictingScheduleId: String(c._id),
              conflictType: sameVehicle ? (sameDriver ? 'both' : 'vehicle') : 'driver',
            }
          );
        }
      }
    }
  }
};

const sanitizePointList = (points, fallbackName, fallbackTime) => {
  if (!points || points.length === 0) return [{ name: fallbackName, time: fallbackTime || '' }];
  return points.map((p) => ({ name: p.name.trim(), time: (p.time || '').trim() }));
};

export const createSchedule = async (body) => {
  const dates = normalizeAndCheckDates(body.availableDates, { enforceFuture: true });

  const [routeDoc, vehicleDoc] = await Promise.all([
    TransportRoute.findById(body.route).lean(),
    Vehicle.findById(body.vehicle).lean(),
  ]);
  if (!routeDoc) throw new ApiError(400, 'Selected route does not exist');
  if (!vehicleDoc) throw new ApiError(400, 'Selected vehicle does not exist');

  const isActive = body.isActive !== false;
  if (isActive && !routeDoc.isActive) throw new ApiError(400, `Route "${routeDoc.name}" is inactive`);
  if (isActive && !vehicleDoc.isActive) throw new ApiError(400, `Vehicle "${vehicleDoc.name}" is inactive`);
  if (!vehicleDoc.serviceCategories.includes(routeDoc.serviceType)) {
    throw new ApiError(
      400,
      `Vehicle "${vehicleDoc.name}" is not configured for service category "${routeDoc.serviceType}"`
    );
  }

  const operatorDoc = await TransportOperator.findById(vehicleDoc.operator).lean();
  if (!operatorDoc) throw new ApiError(400, 'Vehicle operator was not found');
  if (isActive && !operatorDoc.isActive) throw new ApiError(400, `Operator "${operatorDoc.name}" is inactive`);

  const driverId = body.driver !== undefined ? body.driver || null : vehicleDoc.defaultDriver;
  let driverDoc = null;
  if (driverId) {
    driverDoc = await Driver.findById(driverId).lean();
    if (!driverDoc) throw new ApiError(400, 'Selected driver does not exist');
    if (isActive && (!driverDoc.isActive || driverDoc.status === 'suspended')) {
      throw new ApiError(400, `Driver "${driverDoc.fullName}" is inactive or suspended`);
    }
  }

  const { pricingMode, pricePerSeat, fullVehiclePrice } = resolvePricing(body, vehicleDoc, routeDoc);
  const arrivalDayOffset = computeArrivalDayOffset(body.departureTime, body.arrivalTime);

  if (isActive) {
    await assertNoScheduleConflicts({
      vehicleId: vehicleDoc._id,
      driverId: driverDoc?._id || null,
      dates,
      departureTime: body.departureTime,
      arrivalTime: body.arrivalTime,
      arrivalDayOffset,
      excludeId: null,
    });
  }

  const schedule = await TravelSchedule.create({
    route: routeDoc._id,
    vehicle: vehicleDoc._id,
    driver: driverDoc?._id || null,
    operator: vehicleDoc.operator,
    routeName: routeDoc.name,
    origin: routeDoc.origin,
    destination: routeDoc.destination,
    serviceType: routeDoc.serviceType,
    distanceKm: routeDoc.distanceKm,
    estimatedDurationMinutes: routeDoc.estimatedDurationMinutes,
    vehicleSnapshot: {
      name: vehicleDoc.name,
      registrationNumber: vehicleDoc.registrationNumber,
      type: vehicleDoc.type,
      seatingCapacity: vehicleDoc.seatingCapacity,
    },
    driverName: driverDoc?.fullName || '',
    availableDates: dates,
    departureTime: body.departureTime,
    arrivalTime: body.arrivalTime,
    arrivalDayOffset,
    pricingMode,
    pricePerSeat,
    fullVehiclePrice,
    boardingPoints: sanitizePointList(body.boardingPoints, routeDoc.origin, body.departureTime),
    dropoffPoints: sanitizePointList(body.dropoffPoints, routeDoc.destination, body.arrivalTime),
    isActive,
    isSample: Boolean(body.isSample),
    notes: body.notes || '',
  });

  try {
    await syncScheduleInventories(schedule);
  } catch (err) {
    await TravelSchedule.deleteOne({ _id: schedule._id }).catch(() => {});
    throw err;
  }

  return schedule.toObject();
};

export const updateSchedule = async (id, body) => {
  const schedule = await TravelSchedule.findById(id);
  if (!schedule) throw new ApiError(404, 'Schedule not found');

  const prevRouteId = String(schedule.route);
  const prevVehicleId = String(schedule.vehicle);
  const routeId = (body.route ?? schedule.route).toString();
  const vehicleId = (body.vehicle ?? schedule.vehicle).toString();
  const routeChanged = routeId !== prevRouteId;
  const vehicleChanged = vehicleId !== prevVehicleId;
  const nextIsActive = body.isActive !== undefined ? body.isActive : schedule.isActive;

  const [routeDoc, vehicleDoc] = await Promise.all([
    TransportRoute.findById(routeId).lean(),
    Vehicle.findById(vehicleId).lean(),
  ]);
  if (!routeDoc) throw new ApiError(400, 'Selected route does not exist');
  if (!vehicleDoc) throw new ApiError(400, 'Selected vehicle does not exist');
  if (nextIsActive && !routeDoc.isActive) throw new ApiError(400, `Route "${routeDoc.name}" is inactive`);
  if (nextIsActive && !vehicleDoc.isActive) throw new ApiError(400, `Vehicle "${vehicleDoc.name}" is inactive`);
  if (nextIsActive && !vehicleDoc.serviceCategories.includes(routeDoc.serviceType)) {
    throw new ApiError(400, `Vehicle "${vehicleDoc.name}" is not configured for service category "${routeDoc.serviceType}"`);
  }

  const operatorDoc = await TransportOperator.findById(vehicleDoc.operator).lean();
  if (!operatorDoc) throw new ApiError(400, 'Vehicle operator was not found');
  if (nextIsActive && !operatorDoc.isActive) throw new ApiError(400, `Operator "${operatorDoc.name}" is inactive`);

  let driverId;
  if (body.driver !== undefined) driverId = body.driver || null;
  else if (vehicleChanged) driverId = vehicleDoc.defaultDriver ? String(vehicleDoc.defaultDriver) : null;
  else driverId = schedule.driver ? schedule.driver.toString() : null;

  let driverDoc = null;
  if (driverId) {
    driverDoc = await Driver.findById(driverId).lean();
    if (!driverDoc) throw new ApiError(400, 'Selected driver does not exist');
    if (nextIsActive && (!driverDoc.isActive || driverDoc.status === 'suspended')) {
      throw new ApiError(400, `Driver "${driverDoc.fullName}" is inactive or suspended`);
    }
  }

  const dates =
    body.availableDates !== undefined
      ? normalizeAndCheckDates(body.availableDates, { enforceFuture: true })
      : (schedule.availableDates || []).map((d) => new Date(d));

  const relationsChanged = vehicleChanged || routeChanged;
  const pricingInput = {
    pricingMode: body.pricingMode ?? (relationsChanged ? undefined : schedule.pricingMode),
    pricePerSeat: body.pricePerSeat !== undefined ? body.pricePerSeat : relationsChanged ? undefined : schedule.pricePerSeat,
    fullVehiclePrice: body.fullVehiclePrice !== undefined ? body.fullVehiclePrice : relationsChanged ? undefined : schedule.fullVehiclePrice,
  };
  const { pricingMode, pricePerSeat, fullVehiclePrice } = resolvePricing(pricingInput, vehicleDoc, routeDoc);
  const departureTime = body.departureTime ?? schedule.departureTime;
  const arrivalTime = body.arrivalTime ?? schedule.arrivalTime;
  const arrivalDayOffset = computeArrivalDayOffset(departureTime, arrivalTime);

  if (nextIsActive) {
    await assertNoScheduleConflicts({
      vehicleId: vehicleDoc._id,
      driverId: driverDoc?._id || null,
      dates: dates.filter((d) => d.getTime() >= todayUTC().getTime() || body.availableDates !== undefined),
      departureTime,
      arrivalTime,
      arrivalDayOffset,
      excludeId: id,
    });
  }

  if (body.availableDates !== undefined) {
    await assertCanPruneScheduleDates(id, dates);
  }

  schedule.route = routeDoc._id;
  schedule.vehicle = vehicleDoc._id;
  schedule.driver = driverDoc?._id || null;
  schedule.operator = vehicleDoc.operator;
  schedule.routeName = routeDoc.name;
  schedule.origin = routeDoc.origin;
  schedule.destination = routeDoc.destination;
  schedule.serviceType = routeDoc.serviceType;
  schedule.distanceKm = routeDoc.distanceKm;
  schedule.estimatedDurationMinutes = routeDoc.estimatedDurationMinutes;
  schedule.vehicleSnapshot = {
    name: vehicleDoc.name,
    registrationNumber: vehicleDoc.registrationNumber,
    type: vehicleDoc.type,
    seatingCapacity: vehicleDoc.seatingCapacity,
  };
  schedule.driverName = driverDoc?.fullName || '';
  schedule.availableDates = dates;
  schedule.departureTime = departureTime;
  schedule.arrivalTime = arrivalTime;
  schedule.arrivalDayOffset = arrivalDayOffset;
  schedule.pricingMode = pricingMode;
  schedule.pricePerSeat = pricePerSeat;
  schedule.fullVehiclePrice = fullVehiclePrice;
  if (body.boardingPoints !== undefined || (body.departureTime !== undefined && !body.boardingPoints) || (routeChanged && !body.boardingPoints)) {
    schedule.boardingPoints = body.boardingPoints !== undefined
      ? sanitizePointList(body.boardingPoints, routeDoc.origin, departureTime)
      : sanitizePointList([], routeDoc.origin, departureTime);
  }
  if (body.dropoffPoints !== undefined || (body.arrivalTime !== undefined && !body.dropoffPoints) || (routeChanged && !body.dropoffPoints)) {
    schedule.dropoffPoints = body.dropoffPoints !== undefined
      ? sanitizePointList(body.dropoffPoints, routeDoc.destination, arrivalTime)
      : sanitizePointList([], routeDoc.destination, arrivalTime);
  }
  if (body.isActive !== undefined) schedule.isActive = body.isActive;
  if (body.isSample !== undefined) schedule.isSample = body.isSample;
  if (body.notes !== undefined) schedule.notes = body.notes;

  await schedule.save();
  await syncScheduleInventories(schedule);
  return schedule.toObject();
};

export const deleteSchedule = async (id) => {
  const schedule = await TravelSchedule.findById(id);
  if (!schedule) throw new ApiError(404, 'Schedule not found');

  await releaseExpiredHolds({ schedule: id });
  const activeInventory = await SeatInventory.findOne({
    schedule: id,
    seats: { $elemMatch: { status: { $in: ['booked', 'held'] } } },
  })
    .select('_id')
    .lean();
  if (activeInventory) {
    throw new ApiError(409, 'Cannot delete a schedule with held or booked seats. Deactivate it instead.');
  }
  const bookingRefs = await TransportBooking.countDocuments({ schedule: id, status: { $in: ['hold', 'payment_pending', 'confirmed'] } });
  if (bookingRefs > 0) {
    throw new ApiError(409, `Cannot delete a schedule referenced by ${bookingRefs} transport booking(s). Deactivate it instead.`);
  }

  await SeatInventory.deleteMany({ schedule: id });
  await schedule.deleteOne();
  return { deleted: true, id };
};

const getOrFallbackInventorySummary = async (schedule, day, invMap) => {
  const dayKey = formatDayKey(day);
  const key = `${String(schedule._id)}|${dayKey}`;
  let summary = invMap.get(key);
  if (!summary) {
    const vehicle = await Vehicle.findById(schedule.vehicle).select('seatTemplate').lean();
    const total = vehicle?.seatTemplate?.length || vehicle?.seatingCapacity || 0;
    summary = { total, available: total, held: 0, booked: 0, blocked: 0 };
    invMap.set(key, summary);
  }
  return summary;
};

const pickTargetDate = (availableDates, requestedDate) => {
  const sorted = (availableDates || []).map((d) => new Date(d)).sort((a, b) => a.getTime() - b.getTime());
  if (!sorted.length) return null;
  if (requestedDate) return parseDayUTC(requestedDate);
  const todayMs = todayUTC().getTime();
  return sorted.find((d) => d.getTime() >= todayMs) || sorted[sorted.length - 1];
};

export const listPublicSchedules = async (query) => {
  await releaseExpiredHolds({});
  const { page, limit } = buildPagination(query);

  const vehicleFilter = { isActive: true, availabilityStatus: 'available' };
  if (query.type) vehicleFilter.type = query.type;
  if (query.date) {
    const day = parseDayUTC(query.date);
    vehicleFilter.blockedDates = { $nin: [day] };
    vehicleFilter.$or = [{ availableDates: { $size: 0 } }, { availableDates: day }];
  }
  const vehicleIds = await Vehicle.distinct('_id', vehicleFilter);

  const routeFilter = { isActive: true };
  if (query.serviceType) routeFilter.serviceType = query.serviceType;
  if (query.route) routeFilter._id = query.route;
  const routeIds = await TransportRoute.distinct('_id', routeFilter);

  const filter = {
    isActive: true,
    vehicle: { $in: vehicleIds },
    route: { $in: routeIds },
  };
  if (query.origin) filter.origin = new RegExp(escapeRegex(query.origin), 'i');
  if (query.destination) filter.destination = new RegExp(escapeRegex(query.destination), 'i');
  if (query.date) filter.availableDates = parseDayUTC(query.date);
  else filter.availableDates = { $gte: todayUTC() };

  if (query.departureWindow) {
    if (query.departureWindow === 'night') {
      filter.$or = [{ departureTime: { $gte: '21:00' } }, { departureTime: { $lt: '05:00' } }];
    } else if (DEPARTURE_WINDOWS[query.departureWindow]) {
      filter.departureTime = DEPARTURE_WINDOWS[query.departureWindow];
    }
  }

  const schedules = await TravelSchedule.find(filter)
    .populate('vehicle', 'name type seatingCapacity images amenities pricingMode')
    .populate('route', 'name code origin destination serviceType')
    .populate('operator', 'name')
    .limit(500)
    .lean();

  const candidates = [];
  for (const s of schedules) {
    const targetDay = pickTargetDate(s.availableDates, query.date);
    if (!targetDay) continue;
    candidates.push({ s, targetDay });
  }

  const invMap = new Map();
  if (candidates.length) {
    const scheduleIds = candidates.map((c) => c.s._id);
    const minDate = new Date(Math.min(...candidates.map((c) => c.targetDay.getTime())));
    const maxDate = new Date(Math.max(...candidates.map((c) => c.targetDay.getTime())));
    const inventories = await SeatInventory.find({
      schedule: { $in: scheduleIds },
      journeyDate: { $gte: minDate, $lte: maxDate },
    })
      .select('+seats.holdExpiresAt')
      .lean();
    for (const inv of inventories) {
      const seats = (inv.seats || []).map((seat) => ({ status: effectiveSeatStatus(seat) }));
      invMap.set(`${String(inv.schedule)}|${formatDayKey(inv.journeyDate)}`, summarizeMappedSeats(seats));
    }
  }

  const items = [];
  for (const { s, targetDay } of candidates) {
    const summary = await getOrFallbackInventorySummary(s, targetDay, invMap);
    const priceValue = s.pricingMode === 'per_seat' ? s.pricePerSeat : s.fullVehiclePrice;
    if (query.minPrice !== undefined && priceValue < Number(query.minPrice)) continue;
    if (query.maxPrice !== undefined && priceValue > Number(query.maxPrice)) continue;
    if (query.passengers && summary.available < Number(query.passengers)) continue;
    items.push({
      _id: s._id,
      route: s.route,
      routeName: s.routeName,
      origin: s.origin,
      destination: s.destination,
      serviceType: s.serviceType,
      distanceKm: s.distanceKm,
      estimatedDurationMinutes: s.estimatedDurationMinutes,
      vehicle: s.vehicle,
      operator: s.operator,
      departureTime: s.departureTime,
      arrivalTime: s.arrivalTime,
      arrivalDayOffset: s.arrivalDayOffset,
      pricingMode: s.pricingMode,
      pricePerSeat: s.pricePerSeat,
      fullVehiclePrice: s.fullVehiclePrice,
      boardingPoints: s.boardingPoints,
      dropoffPoints: s.dropoffPoints,
      availableDates: s.availableDates.map(formatDayKey),
      journeyDate: formatDayKey(targetDay),
      seatSummary: summary,
    });
  }

  items.sort((a, b) => {
    const pa = a.pricingMode === 'per_seat' ? a.pricePerSeat : a.fullVehiclePrice;
    const pb = b.pricingMode === 'per_seat' ? b.pricePerSeat : b.fullVehiclePrice;
    return pa - pb || a.departureTime.localeCompare(b.departureTime);
  });

  const total = items.length;
  const skip = (page - 1) * limit;
  return { schedules: items.slice(skip, skip + limit), pagination: paginationMeta(page, limit, total) };
};

export const listAdminSchedules = async (query) => {
  await releaseExpiredHolds({});
  const { page, limit, skip } = buildPagination(query);
  const filter = {};
  if (query.route) filter.route = query.route;
  if (query.vehicle) filter.vehicle = query.vehicle;
  if (query.driver) filter.driver = query.driver;
  if (query.operator) filter.operator = query.operator;
  if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.date) filter.availableDates = parseDayUTC(query.date);
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ origin: rx }, { destination: rx }, { routeName: rx }, { driverName: rx }, { 'vehicleSnapshot.name': rx }];
  }

  const [docs, total, activeCount, allCount] = await Promise.all([
    TravelSchedule.find(filter)
      .populate('route', 'name code origin destination serviceType isActive')
      .populate('vehicle', 'name registrationNumber type seatingCapacity availabilityStatus isActive seatTemplate layout')
      .populate('driver', 'fullName phone status isActive')
      .populate('operator', 'name code')
      .sort({ departureTime: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TravelSchedule.countDocuments(filter),
    TravelSchedule.countDocuments({ isActive: true }),
    TravelSchedule.countDocuments({}),
  ]);

  const invMap = new Map();
  const targetPairs = docs.map((s) => ({ s, targetDay: pickTargetDate(s.availableDates, query.date) })).filter((x) => x.targetDay);
  if (targetPairs.length) {
    const inventories = await SeatInventory.find({
      schedule: { $in: targetPairs.map((t) => t.s._id) },
      journeyDate: { $gte: new Date(Math.min(...targetPairs.map((t) => t.targetDay.getTime()))), $lte: new Date(Math.max(...targetPairs.map((t) => t.targetDay.getTime()))) },
    })
      .select('+seats.holdExpiresAt')
      .lean();
    for (const inv of inventories) {
      const seats = (inv.seats || []).map((seat) => ({ status: effectiveSeatStatus(seat) }));
      invMap.set(`${String(inv.schedule)}|${formatDayKey(inv.journeyDate)}`, summarizeMappedSeats(seats));
    }
  }

  const schedules = [];
  for (const { s, targetDay } of targetPairs) {
    const { _id, ...rest } = s;
    const summary = await getOrFallbackInventorySummary(s, targetDay, invMap);
    schedules.push({
      ...rest,
      _id,
      availableDates: (s.availableDates || []).map(formatDayKey),
      summaryDate: targetDay ? formatDayKey(targetDay) : null,
      seatSummary: summary,
    });
  }

  return {
    schedules,
    pagination: paginationMeta(page, limit, total),
    stats: { total: allCount, active: activeCount, inactive: allCount - activeCount },
  };
};

export const getScheduleById = async (id, { admin = false } = {}) => {
  const query = TravelSchedule.findById(id)
    .populate('route', 'name code origin destination serviceType isActive distanceKm estimatedDurationMinutes')
    .populate('operator', admin ? 'name code phone' : 'name')
    .populate('vehicle', admin ? 'name registrationNumber type seatingCapacity availabilityStatus isActive images amenities pricingMode' : 'name type seatingCapacity images amenities availabilityStatus isActive')
    .populate('driver', admin ? 'fullName phone status isActive' : 'fullName');

  const doc = await query.lean();
  if (!doc || (!doc.isActive && !admin)) throw new ApiError(404, 'Schedule not found');
  const obj = {
    ...doc,
    availableDates: (doc.availableDates || []).map(formatDayKey),
  };
  if (!admin) delete obj.driver;
  return obj;
};
