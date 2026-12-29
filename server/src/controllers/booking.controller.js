import Booking from '../models/Booking.model.js';
import Package from '../models/Package.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { streamInvoicePdf } from '../utils/invoicePdf.js';
import {
  trackEmailTask,
  sendBookingCreatedEmail,
  sendBookingCancelledEmail,
  sendBookingStatusUpdatedEmail,
} from '../services/email.service.js';
import {
  validateAndQuote,
  createBooking,
  cancelBookingByActor,
  updateBookingStatusByAdmin,
  CANCELABLE_STATUSES,
} from '../services/booking.service.js';

export const getBookingQuote = asyncHandler(async (req, res) => {
  const quote = await validateAndQuote(req.validated.body);
  res.json({
    success: true,
    data: {
      quote: {
        travelDate: quote.travelDate,
        passengers: quote.passengers,
        package: quote.pkg
          ? {
              id: quote.pkg._id,
              title: quote.pkg.title,
              slug: quote.pkg.slug,
              durationDays: quote.pkg.durationDays,
              durationNights: quote.pkg.durationNights,
              pricePerPerson: quote.pkg.pricePerPerson,
            }
          : null,
        rooms: quote.roomItems,
        transports: quote.transportItems,
        pricing: quote.pricing,
      },
    },
  });
});

export const createBookingHandler = asyncHandler(async (req, res) => {
  const booking = await createBooking(req.user._id, req.validated.body);
  trackEmailTask(sendBookingCreatedEmail(booking));
  res.status(201).json({
    success: true,
    message: 'Booking created. Complete payment to confirm your journey.',
    data: { booking },
  });
});

export const listMyBookings = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
  const filter = { user: req.user._id };
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;

  const [bookings, total] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Booking.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: { bookings, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } },
  });
});

export const getMyBookingStats = asyncHandler(async (req, res) => {
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  const [totalBookings, upcomingTrips, confirmedCount] = await Promise.all([
    Booking.countDocuments({ user: req.user._id }),
    Booking.countDocuments({
      user: req.user._id,
      travelDate: { $gte: startOfToday },
      status: { $in: ['pending', 'payment_pending', 'confirmed'] },
    }),
    Booking.countDocuments({ user: req.user._id, status: 'confirmed' }),
  ]);
  res.json({ success: true, data: { totalBookings, upcomingTrips, confirmedCount } });
});

export const getBookingById = asyncHandler(async (req, res) => {
  const query = /^[a-fA-F0-9]{24}$/.test(req.params.id)
    ? { $or: [{ _id: req.params.id }, { bookingId: req.params.id }] }
    : { bookingId: req.params.id };
  const booking = await Booking.findOne(query).populate('package', 'title slug');
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (req.user.role !== 'admin' && String(booking.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You do not have access to this booking');
  }
  res.json({
    success: true,
    data: {
      booking: {
        ...booking.toObject(),
        canCancel: CANCELABLE_STATUSES.includes(booking.status),
      },
    },
  });
});

export const cancelBookingHandler = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (req.user.role !== 'admin' && String(booking.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You do not have access to this booking');
  }
  const updated = await cancelBookingByActor(booking, req.user.role, req.validated.body.reason);
  trackEmailTask(sendBookingCancelledEmail(updated));
  res.json({ success: true, message: updated.status === 'refund_pending' ? 'Cancellation requested. Refund is pending review.' : 'Booking cancelled and inventory released.', data: { booking: updated } });
});

export const downloadInvoice = asyncHandler(async (req, res) => {
  const query = /^[a-fA-F0-9]{24}$/.test(req.params.id) ? { _id: req.params.id } : { bookingId: req.params.id };
  const booking = await Booking.findOne(query);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (req.user.role !== 'admin' && String(booking.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You do not have access to this booking');
  }
  streamInvoicePdf(res, booking);
});

export const adminListBookings = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 15, 1), 100);
  const filter = {};

  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ bookingId: rx }, { 'passengers.email': rx }, { 'passengers.fullName': rx }, { 'passengers.mobile': rx }];
  }
  if (req.query.from || req.query.to) {
    filter.travelDate = {};
    if (req.query.from) filter.travelDate.$gte = new Date(`${req.query.from}T00:00:00.000Z`);
    if (req.query.to) filter.travelDate.$lte = new Date(`${req.query.to}T23:59:59.999Z`);
  }

  const [bookings, total, totals] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Booking.countDocuments(filter),
    Booking.aggregate([
      { $match: filter },
      { $group: { _id: null, revenue: { $sum: '$pricing.totalAmount' }, count: { $sum: 1 } } },
    ]),
  ]);

  const byStatus = await Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
  const statusCounts = byStatus.reduce((acc, s) => ({ ...acc, [s._id]: s.count }), {});

  res.json({
    success: true,
    data: {
      bookings,
      statusCounts,
      summary: { revenue: totals[0]?.revenue || 0, matchedCount: totals[0]?.count || 0 },
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    },
  });
});

export const adminUpdateBookingStatus = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new ApiError(404, 'Booking not found');
  const prevStatus = booking.status;
  const updated = await updateBookingStatusByAdmin(booking, req.validated.body.status, req.validated.body.note);
  if (updated.status !== prevStatus) {
    trackEmailTask(sendBookingStatusUpdatedEmail(updated, req.validated.body.note || ''));
  }
  res.json({ success: true, message: 'Booking status updated', data: { booking: updated } });
});

export const checkPackageAvailabilityForBooking = asyncHandler(async (req, res) => {
  const pkg = await Package.findById(req.params.packageId);
  if (!pkg || !pkg.isActive) throw new ApiError(404, 'Package not found');
  const guests = Math.max(Number(req.query.guests) || 1, 1);
  res.json({
    success: true,
    data: {
      availableSeats: pkg.availableSeats,
      seatsSufficient: pkg.availableSeats >= guests,
      availableDates: pkg.availableDates,
    },
  });
});
