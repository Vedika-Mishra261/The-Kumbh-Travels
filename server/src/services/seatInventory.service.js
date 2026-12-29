import SeatInventory from '../models/SeatInventory.model.js';
import TravelSchedule from '../models/TravelSchedule.model.js';
import Vehicle from '../models/Vehicle.model.js';
import TransportRoute from '../models/Route.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
  parseDayUTC,
  formatDayKey,
  todayUTC,
} from './fleet.constants.js';
import { buildPagination, paginationMeta, escapeRegex } from '../validators/fleetCommon.js';

const PRIVATE_SELECT = '+seats.holdToken +seats.holdExpiresAt +seats.holdBy +seats.booking +seats.transportBooking';

export const effectiveSeatStatus = (seat, nowMs = Date.now()) => {
  if (seat.status === 'held' && seat.holdExpiresAt && new Date(seat.holdExpiresAt).getTime() <= nowMs) {
    return 'available';
  }
  return seat.status;
};

export const summarizeMappedSeats = (seats = []) => {
  const summary = { total: seats.length, available: 0, held: 0, booked: 0, blocked: 0 };
  for (const s of seats) {
    if (summary[s.status] !== undefined) summary[s.status] += 1;
  }
  return summary;
};

export const releaseExpiredHolds = async (extraFilter = {}) => {
  const now = new Date();
  const candidates = await SeatInventory.find({
    ...extraFilter,
    seats: { $elemMatch: { status: 'held', holdExpiresAt: { $ne: null, $lte: now } } },
  })
    .select('_id')
    .limit(500)
    .lean();

  let releasedDocs = 0;
  for (const c of candidates) {
    const res = await SeatInventory.updateOne(
      { _id: c._id, seats: { $elemMatch: { status: 'held', holdExpiresAt: { $ne: null, $lte: now } } } },
      [
        {
          $set: {
            seats: {
              $map: {
                input: '$seats',
                as: 's',
                in: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$$s.status', 'held'] },
                        { $ne: ['$$s.holdExpiresAt', null] },
                        { $lte: ['$$s.holdExpiresAt', now] },
                      ],
                    },
                    { $mergeObjects: ['$$s', { status: 'available', holdToken: null, holdExpiresAt: null, holdBy: null }] },
                    '$$s',
                  ],
                },
              },
            },
          },
        },
      ]
    );
    if (res.modifiedCount) releasedDocs += 1;
  }
  return releasedDocs;
};

export const buildInventorySeats = (schedule, vehicle, existingSeats = []) => {
  const existingByNumber = new Map(existingSeats.map((s) => [String(s.seatNumber), s]));
  const template = vehicle.seatTemplate || [];
  const baseSeatPrice = Math.max(0, Math.round(Number(schedule.pricePerSeat || 0)));

  return template.map((t) => {
    const seatNumber = String(t.seatNumber);
    const computedPrice = Math.max(0, Math.round(baseSeatPrice + Number(t.priceDelta || 0)));
    const prev = existingByNumber.get(seatNumber);
    if (prev) {
      const status = effectiveSeatStatus(prev);
      if (status === 'booked' || status === 'held' || status === 'blocked') {
        return {
          seatNumber,
          row: prev.row,
          column: prev.column,
          deck: prev.deck,
          position: prev.position,
          berth: prev.berth,
          price: prev.price ?? computedPrice,
          status,
          holdToken: status === 'held' ? prev.holdToken ?? null : null,
          holdExpiresAt: status === 'held' ? prev.holdExpiresAt ?? null : null,
          holdBy: status === 'held' ? prev.holdBy ?? null : null,
          booking: status === 'booked' ? prev.booking ?? null : null,
          transportBooking: status === 'booked' ? prev.transportBooking ?? null : null,
        };
      }
    }
    return {
      seatNumber,
      row: t.row,
      column: t.column,
      deck: t.deck || 'main',
      position: t.position || 'window',
      berth: t.berth || 'seater',
      price: computedPrice,
      status: 'available',
      holdToken: null,
      holdExpiresAt: null,
      holdBy: null,
      booking: null,
      transportBooking: null,
    };
  });
};

export const assertCanPruneScheduleDates = async (scheduleId, newDates) => {
  await releaseExpiredHolds({ schedule: scheduleId });
  const nextSet = new Set((newDates || []).map((d) => formatDayKey(d)));
  const existing = await SeatInventory.find({ schedule: scheduleId }).select('journeyDate seats.status').lean();
  const blocked = [];
  for (const inv of existing) {
    const key = formatDayKey(inv.journeyDate);
    if (nextSet.has(key)) continue;
    const activeCount = (inv.seats || []).filter((s) => s.status === 'booked' || s.status === 'held').length;
    if (activeCount > 0) blocked.push({ date: key, activeSeats: activeCount });
  }
  if (blocked.length) {
    throw new ApiError(
      409,
      `Cannot remove schedule date(s) that have held or booked seats: ${blocked.map((b) => b.date).join(', ')}`,
      { dates: blocked }
    );
  }
};

export const syncScheduleInventories = async (scheduleInput) => {
  const schedule = scheduleInput.toObject ? scheduleInput.toObject() : scheduleInput;
  const vehicle = await Vehicle.findById(schedule.vehicle).lean();
  if (!vehicle) throw new ApiError(400, 'Schedule vehicle not found');

  await releaseExpiredHolds({ schedule: schedule._id });

  const targetDates = (schedule.availableDates || []).map(parseDayUTC).filter(Boolean);
  const targetKeySet = new Set(targetDates.map((d) => formatDayKey(d)));
  const existingDocs = await SeatInventory.find({ schedule: schedule._id }).select(PRIVATE_SELECT).lean();
  const existingByKey = new Map(existingDocs.map((doc) => [formatDayKey(doc.journeyDate), doc]));

  const removed = existingDocs.filter((doc) => !targetKeySet.has(formatDayKey(doc.journeyDate)));
  for (const doc of removed) {
    const res = await SeatInventory.deleteOne({
      _id: doc._id,
      seats: { $not: { $elemMatch: { status: { $in: ['booked', 'held'] } } } },
    });
    if (res.deletedCount !== 1) {
      throw new ApiError(409, `Cannot remove date ${formatDayKey(doc.journeyDate)} because it has active holds or bookings`);
    }
  }

  for (const day of targetDates) {
    const key = formatDayKey(day);
    const existing = existingByKey.get(key);
    const seats = buildInventorySeats(schedule, vehicle, existing?.seats || []);
    if (existing) {
      await SeatInventory.updateOne(
        { _id: existing._id },
        { $set: { vehicle: schedule.vehicle, route: schedule.route, bookingMode: schedule.pricingMode, seats } }
      );
    } else {
      try {
        await SeatInventory.create({
          schedule: schedule._id,
          journeyDate: day,
          vehicle: schedule.vehicle,
          route: schedule.route,
          bookingMode: schedule.pricingMode,
          seats,
        });
      } catch (err) {
        if (err.code !== 11000) throw err;
        await SeatInventory.updateOne(
          { schedule: schedule._id, journeyDate: day },
          { $set: { vehicle: schedule.vehicle, route: schedule.route, bookingMode: schedule.pricingMode, seats } }
        );
      }
    }
  }

  return { dates: targetDates.length };
};

export const getOrCreateInventory = async (schedule, journeyDate) => {
  const day = parseDayUTC(journeyDate);
  let inv = await SeatInventory.findOne({ schedule: schedule._id, journeyDate: day }).select(PRIVATE_SELECT);
  if (inv) return inv;
  const vehicle = await Vehicle.findById(schedule.vehicle).lean();
  if (!vehicle) throw new ApiError(400, 'Schedule vehicle not found');
  const seats = buildInventorySeats(schedule, vehicle, []);
  try {
    inv = await SeatInventory.create({
      schedule: schedule._id,
      journeyDate: day,
      vehicle: schedule.vehicle,
      route: schedule.route,
      bookingMode: schedule.pricingMode,
      seats,
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    inv = await SeatInventory.findOne({ schedule: schedule._id, journeyDate: day });
  }
  return SeatInventory.findById(inv._id).select(PRIVATE_SELECT);
};

const computeBookability = ({ schedule, vehicle, route, day }) => {
  const key = formatDayKey(day);
  if (!schedule.isActive) return { allowed: false, reason: 'This schedule is currently inactive' };
  if (!route || !route.isActive) return { allowed: false, reason: 'This route is currently inactive' };
  if (!vehicle || !vehicle.isActive) return { allowed: false, reason: 'This vehicle is currently inactive' };
  if (vehicle.availabilityStatus !== 'available') {
    return {
      allowed: false,
      reason: vehicle.availabilityStatus === 'maintenance' ? 'Vehicle is under maintenance on this date' : 'Vehicle is out of service',
    };
  }
  if (day.getTime() < todayUTC().getTime()) return { allowed: false, reason: 'This journey date has already passed' };
  if ((vehicle.availableDates || []).length > 0 && !vehicle.availableDates.some((d) => formatDayKey(d) === key)) {
    return { allowed: false, reason: 'Vehicle is not available on this date' };
  }
  if ((vehicle.blockedDates || []).some((d) => formatDayKey(d) === key)) {
    return { allowed: false, reason: 'Vehicle is blocked for maintenance/operations on this date' };
  }
  return { allowed: true, reason: '' };
};

export const getScheduleSeatMap = async ({ scheduleId, dateStr, isAdmin = false }) => {
  const schedule = await TravelSchedule.findById(scheduleId).lean();
  if (!schedule || (!schedule.isActive && !isAdmin)) {
    throw new ApiError(404, 'Schedule not found or not active');
  }
  const day = parseDayUTC(dateStr);
  if (!day) throw new ApiError(400, 'A valid journey date (YYYY-MM-DD) is required');
  const key = formatDayKey(day);
  const operatesOnDate = (schedule.availableDates || []).some((d) => formatDayKey(d) === key);
  if (!operatesOnDate) {
    throw new ApiError(400, `This schedule does not operate on ${key}`);
  }

  const [vehicle, route] = await Promise.all([
    Vehicle.findById(schedule.vehicle).lean(),
    TransportRoute.findById(schedule.route).lean(),
  ]);

  let inv = await SeatInventory.findOne({ schedule: schedule._id, journeyDate: day }).select('+seats.holdExpiresAt').lean();
  if (!inv) {
    await getOrCreateInventory(schedule, day);
    inv = await SeatInventory.findOne({ schedule: schedule._id, journeyDate: day }).select('+seats.holdExpiresAt').lean();
  } else if ((inv.seats || []).some((s) => s.status === 'held' && s.holdExpiresAt && new Date(s.holdExpiresAt).getTime() <= Date.now())) {
    await releaseExpiredHolds({ _id: inv._id });
    inv = await SeatInventory.findOne({ schedule: schedule._id, journeyDate: day }).select('+seats.holdExpiresAt').lean();
  }

  const seats = (inv?.seats || []).map((s) => {
    const base = {
      seatNumber: s.seatNumber,
      row: s.row,
      column: s.column,
      deck: s.deck,
      position: s.position,
      berth: s.berth,
      price: s.price,
      status: effectiveSeatStatus(s),
    };
    if (isAdmin) base.holdExpiresAt = s.status === 'held' ? s.holdExpiresAt || null : null;
    return base;
  });

  return {
    schedule: {
      id: String(schedule._id),
      routeName: schedule.routeName,
      origin: schedule.origin,
      destination: schedule.destination,
      serviceType: schedule.serviceType,
      departureTime: schedule.departureTime,
      arrivalTime: schedule.arrivalTime,
      arrivalDayOffset: schedule.arrivalDayOffset,
      isActive: schedule.isActive,
      vehicle: vehicle
        ? {
            id: String(vehicle._id),
            name: vehicle.name,
            type: vehicle.type,
            registrationNumber: vehicle.registrationNumber,
            seatingCapacity: vehicle.seatingCapacity,
            availabilityStatus: vehicle.availabilityStatus,
            isActive: vehicle.isActive,
          }
        : null,
    },
    journeyDate: key,
    bookingMode: inv?.bookingMode || schedule.pricingMode,
    pricePerSeat: schedule.pricePerSeat,
    fullVehiclePrice: schedule.fullVehiclePrice,
    bookable: computeBookability({ schedule, vehicle, route, day }),
    summary: summarizeMappedSeats(seats),
    seats,
  };
};

export const adminBlockUnblockSeats = async ({ inventoryId, seatNumbers, action }) => {
  const requested = [...new Set((seatNumbers || []).map(String))];
  if (!requested.length) throw new ApiError(400, 'Select at least one seat');

  await releaseExpiredHolds({ _id: inventoryId });
  const doc = await SeatInventory.findById(inventoryId).select('+seats.holdExpiresAt').lean();
  if (!doc) throw new ApiError(404, 'Seat inventory record not found');

  const byNumber = new Map((doc.seats || []).map((s) => [String(s.seatNumber), s]));
  const missing = requested.filter((n) => !byNumber.has(n));
  if (missing.length) {
    throw new ApiError(400, `Seat number(s) not found in this inventory: ${missing.join(', ')}`, { seatNumbers: missing });
  }

  const fromStatus = action === 'block' ? 'available' : 'blocked';
  const toStatus = action === 'block' ? 'blocked' : 'available';
  const conflicts = requested
    .filter((n) => byNumber.get(n).status !== fromStatus)
    .map((n) => {
      const s = byNumber.get(n);
      return {
        seatNumber: n,
        status: s.status,
        holdExpiresAt: s.status === 'held' ? s.holdExpiresAt || null : undefined,
        reason:
          action === 'unblock' && s.status === 'held'
            ? 'Seat has an active hold and cannot be unblocked by admin'
            : action === 'unblock' && s.status === 'booked'
              ? 'Seat is booked and cannot be unblocked'
              : `Seat is ${s.status}, expected ${fromStatus}`,
      };
    });

  if (conflicts.length) {
    throw new ApiError(
      409,
      `Cannot ${action} seat(s): ${conflicts.map((c) => `${c.seatNumber} (${c.status})`).join(', ')}. No seats were changed.`,
      { conflicts }
    );
  }

  const res = await SeatInventory.updateOne(
    {
      _id: inventoryId,
      seats: { $all: requested.map((n) => ({ $elemMatch: { seatNumber: n, status: fromStatus } })) },
    },
    {
      $set: {
        'seats.$[elem].status': toStatus,
        'seats.$[elem].holdToken': null,
        'seats.$[elem].holdExpiresAt': null,
        'seats.$[elem].holdBy': null,
      },
    },
    { arrayFilters: [{ 'elem.seatNumber': { $in: requested } }] }
  );

  if (res.modifiedCount !== 1) {
    const fresh = await SeatInventory.findById(inventoryId).select('seats.seatNumber seats.status').lean();
    const changed = (fresh?.seats || [])
      .filter((s) => requested.includes(String(s.seatNumber)) && s.status !== fromStatus)
      .map((s) => ({ seatNumber: s.seatNumber, status: s.status }));
    throw new ApiError(
      409,
      `Seat status changed concurrently. No partial update was applied. Current states: ${changed.map((c) => `${c.seatNumber}=${c.status}`).join(', ')}`,
      { conflicts: changed }
    );
  }

  const updated = await SeatInventory.findById(inventoryId).select('+seats.holdExpiresAt').lean();
  const mapped = (updated.seats || []).map((s) => ({
    seatNumber: s.seatNumber,
    row: s.row,
    column: s.column,
    deck: s.deck,
    position: s.position,
    berth: s.berth,
    price: s.price,
    status: effectiveSeatStatus(s),
    holdExpiresAt: s.status === 'held' ? s.holdExpiresAt || null : null,
  }));

  return { seats: mapped, summary: summarizeMappedSeats(mapped) };
};

export const getSeatInventoryAdminById = async (id) => {
  await releaseExpiredHolds({ _id: id });
  const doc = await SeatInventory.findById(id)
    .select('+seats.holdExpiresAt')
    .populate('schedule', 'origin destination routeName departureTime arrivalTime isActive pricingMode availableDates')
    .populate('vehicle', 'name registrationNumber type seatingCapacity availabilityStatus')
    .populate('route', 'name code origin destination serviceType')
    .lean();
  if (!doc) throw new ApiError(404, 'Seat inventory record not found');
  const seats = (doc.seats || []).map((s) => ({
    seatNumber: s.seatNumber,
    row: s.row,
    column: s.column,
    deck: s.deck,
    position: s.position,
    berth: s.berth,
    price: s.price,
    status: effectiveSeatStatus(s),
    holdExpiresAt: s.status === 'held' ? s.holdExpiresAt || null : null,
  }));
  return {
    _id: doc._id,
    schedule: doc.schedule,
    journeyDate: formatDayKey(doc.journeyDate),
    vehicle: doc.vehicle,
    route: doc.route,
    bookingMode: doc.bookingMode,
    seats,
    summary: summarizeMappedSeats(seats),
    updatedAt: doc.updatedAt,
  };
};

export const listSeatInventoriesAdmin = async (query) => {
  await releaseExpiredHolds({});
  const { page, limit, skip } = buildPagination(query);
  const filter = {};
  if (query.schedule) filter.schedule = query.schedule;
  if (query.vehicle) filter.vehicle = query.vehicle;
  if (query.date) filter.journeyDate = parseDayUTC(query.date);
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    const matchingSchedules = await TravelSchedule.find({
      $or: [{ origin: rx }, { destination: rx }, { routeName: rx }],
    })
      .select('_id')
      .limit(200)
      .lean();
    if (!filter.schedule) filter.schedule = { $in: matchingSchedules.map((s) => s._id) };
  }

  const [items, total] = await Promise.all([
    SeatInventory.find(filter)
      .sort({ journeyDate: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('schedule', 'origin destination routeName departureTime arrivalTime isActive pricingMode')
      .populate('vehicle', 'name registrationNumber type seatingCapacity availabilityStatus')
      .populate('route', 'name code origin destination serviceType')
      .lean(),
    SeatInventory.countDocuments(filter),
  ]);

  return {
    items: items.map((doc) => ({
      _id: doc._id,
      schedule: doc.schedule,
      journeyDate: formatDayKey(doc.journeyDate),
      vehicle: doc.vehicle,
      route: doc.route,
      bookingMode: doc.bookingMode,
      summary: summarizeMappedSeats((doc.seats || []).map((s) => ({ status: effectiveSeatStatus(s) }))),
      updatedAt: doc.updatedAt,
    })),
    pagination: paginationMeta(page, limit, total),
  };
};
