import TransportBooking from '../models/TransportBooking.model.js';
import { parseDayUTC } from './fleet.constants.js';
import { buildPagination, paginationMeta, escapeRegex } from '../validators/fleetCommon.js';

const mapItem = (doc) => {
  const { seatHoldToken, ...rest } = doc;
  return rest;
};

export const listAdminTransportBookings = async (query) => {
  const { page, limit, skip } = buildPagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.date) filter.journeyDate = parseDayUTC(query.date);
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { bookingNumber: rx },
      { 'passengers.fullName': rx },
      { 'vehicleSnapshot.name': rx },
      { 'vehicleSnapshot.registrationNumber': rx },
    ];
  }

  const [items, total, statusGroups] = await Promise.all([
    TransportBooking.find(filter)
      .populate('user', 'name email phone')
      .populate('booking', 'bookingId status travelDate')
      .populate('schedule', 'departureTime arrivalTime')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TransportBooking.countDocuments(filter),
    TransportBooking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const statusCounts = {
    hold: 0,
    payment_pending: 0,
    confirmed: 0,
    cancelled: 0,
    refund_pending: 0,
    refunded: 0,
  };
  let allTotal = 0;
  for (const g of statusGroups) {
    statusCounts[g._id] = g.count;
    allTotal += g.count;
  }

  return {
    bookings: items.map(mapItem),
    pagination: paginationMeta(page, limit, total),
    statusCounts,
    totalRecords: allTotal,
  };
};

export const listMyTransportBookings = async (userId, query) => {
  const { page, limit, skip } = buildPagination(query);
  const filter = { user: userId };
  const [items, total] = await Promise.all([
    TransportBooking.find(filter)
      .populate('booking', 'bookingId status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TransportBooking.countDocuments(filter),
  ]);
  return { bookings: items.map(mapItem), pagination: paginationMeta(page, limit, total) };
};
