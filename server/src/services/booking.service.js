import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';
import Booking, { BOOKING_STATUSES } from '../models/Booking.model.js';
import Package from '../models/Package.model.js';
import Room from '../models/Room.model.js';
import Transport from '../models/Transport.model.js';
import { generateBookingId } from '../utils/bookingId.js';

const parseDay = (input) => {
  const d = typeof input === 'string' && /^\d{4}-\d{2}-\d{2}/.test(input) ? new Date(`${input.slice(0, 10)}T00:00:00.000Z`) : new Date(input);
  if (Number.isNaN(d.getTime())) throw new ApiError(400, 'Invalid date provided');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

const toDayKey = (date) => new Date(date).toISOString().slice(0, 10);

const addDays = (date, n) => new Date(date.getTime() + n * 86400000);

const diffDays = (a, b) => Math.round((a.getTime() - b.getTime()) / 86400000);

const dateInList = (dates, target) => {
  if (!Array.isArray(dates) || dates.length === 0) return true;
  const key = toDayKey(target);
  return dates.some((d) => toDayKey(d) === key);
};

export const validateAndQuote = async (input) => {
  const today = parseDay(new Date());
  const travelDate = parseDay(input.travelDate);
  if (travelDate < today) throw new ApiError(400, 'Travel date cannot be in the past');

  const { fullName, email, mobile, adults, children, specialRequirements = '' } = input.passengers;
  const totalGuests = adults + children;
  if (totalGuests < 1) throw new ApiError(400, 'At least one traveller is required');

  let pkg = null;
  let packageAmount = 0;
  if (input.packageId) {
    pkg = await Package.findOne({ _id: input.packageId, isActive: true });
    if (!pkg) throw new ApiError(404, 'Package not found or inactive');
    if (!dateInList(pkg.availableDates, travelDate)) {
      throw new ApiError(409, 'Selected package does not operate on the chosen travel date');
    }
    if (pkg.availableSeats < totalGuests) {
      throw new ApiError(409, `Only ${pkg.availableSeats} seats remaining for this package`);
    }
    packageAmount = pkg.pricePerPerson * totalGuests;
  }

  const roomItems = [];
  let hotelAmount = 0;
  const seenRooms = new Set();
  for (const r of input.rooms || []) {
    if (seenRooms.has(r.roomId)) throw new ApiError(400, 'Duplicate room selection detected');
    seenRooms.add(r.roomId);
    const room = await Room.findById(r.roomId).populate('hotel', 'name city isActive');
    if (!room || !room.isActive || !room.hotel || !room.hotel.isActive) {
      throw new ApiError(409, 'Selected accommodation is no longer available');
    }
    const checkIn = r.checkIn ? parseDay(r.checkIn) : travelDate;
    if (checkIn < today) throw new ApiError(400, 'Check-in date cannot be in the past');
    const defaultNights = pkg ? Math.max(pkg.durationNights, 1) : 1;
    const checkOut = r.checkOut ? parseDay(r.checkOut) : addDays(checkIn, defaultNights);
    const nights = diffDays(checkOut, checkIn);
    if (nights < 1) throw new ApiError(400, 'Check-out must be after check-in');
    const guests = r.guests || totalGuests;
    const roomsRequested = r.roomsRequested || 1;
    if (guests > room.maxGuests * roomsRequested) {
      throw new ApiError(400, `${room.type} allows maximum ${room.maxGuests} guests per room`);
    }
    if (room.availableRooms < roomsRequested) {
      throw new ApiError(409, `Only ${room.availableRooms} rooms left for ${room.hotel.name} (${room.type})`);
    }
    const lineTotal = room.pricePerNight * roomsRequested * nights;
    hotelAmount += lineTotal;
    roomItems.push({
      room: room._id,
      hotel: room.hotel._id,
      hotelName: room.hotel.name,
      roomType: room.type,
      checkIn,
      checkOut,
      nights,
      roomsRequested,
      guests,
      pricePerNight: room.pricePerNight,
      totalAmount: lineTotal,
    });
  }

  const transportItems = [];
  let transportAmount = 0;
  const seenTransports = new Set();
  for (const t of input.transports || []) {
    if (seenTransports.has(t.transportId)) throw new ApiError(400, 'Duplicate transport selection detected');
    seenTransports.add(t.transportId);
    const tr = await Transport.findById(t.transportId);
    if (!tr || !tr.isActive) throw new ApiError(409, 'Selected transport service is no longer available');
    const serviceDate = t.date ? parseDay(t.date) : travelDate;
    if (!dateInList(tr.availableDates, serviceDate)) {
      throw new ApiError(409, `${tr.name} does not operate on ${toDayKey(serviceDate)}`);
    }
    const quantity = t.quantity || 1;
    const passengers = t.passengers || (tr.pricingType === 'per_vehicle' ? totalGuests : quantity);
    if (tr.pricingType === 'per_vehicle' && passengers > tr.passengerCapacity * quantity) {
      throw new ApiError(400, `${tr.name} carries up to ${tr.passengerCapacity * quantity} passengers for quantity ${quantity}`);
    }
    if (tr.availableUnits < quantity) {
      throw new ApiError(409, `Only ${tr.availableUnits} units left for ${tr.name}`);
    }
    const lineTotal = tr.price * quantity;
    transportAmount += lineTotal;
    transportItems.push({
      transport: tr._id,
      name: tr.name,
      pickupLocation: tr.pickupLocation,
      dropLocation: tr.dropLocation,
      pricingType: tr.pricingType,
      date: serviceDate,
      quantity,
      passengers,
      price: tr.price,
      totalAmount: lineTotal,
    });
  }

  const totalAmount = packageAmount + hotelAmount + transportAmount;
  if (totalAmount <= 0) throw new ApiError(400, 'Booking amount must be greater than zero');

  return {
    travelDate,
    totalGuests,
    pkg,
    roomItems,
    transportItems,
    passengers: { fullName, email, mobile, adults, children, totalGuests, specialRequirements },
    pricing: { packageAmount, hotelAmount, transportAmount, totalAmount, currency: 'INR' },
  };
};

let txSupportCache = null;
export const supportsTransactions = async () => {
  if (txSupportCache !== null) return txSupportCache;
  try {
    const type = mongoose.connection.client?.topology?.description?.type || '';
    txSupportCache = type === 'ReplicaSetWithPrimary' || type === 'Sharded';
  } catch {
    txSupportCache = false;
  }
  return txSupportCache;
};

const holdInventoryAtomic = async (quote, session = null) => {
  const opts = session ? { session, new: true } : { new: true };
  let heldPkg = false;
  const heldRooms = [];
  const heldTransports = [];

  try {
    if (quote.pkg) {
      const updatedPkg = await Package.findOneAndUpdate(
        { _id: quote.pkg._id, isActive: true, availableSeats: { $gte: quote.totalGuests } },
        { $inc: { availableSeats: -quote.totalGuests } },
        opts
      );
      if (!updatedPkg) throw new ApiError(409, 'Seats just sold out for this package. Please choose fewer travellers or another date.');
      heldPkg = true;
    }

    for (const r of quote.roomItems) {
      const updatedRoom = await Room.findOneAndUpdate(
        { _id: r.room, isActive: true, availableRooms: { $gte: r.roomsRequested } },
        { $inc: { availableRooms: -r.roomsRequested } },
        opts
      );
      if (!updatedRoom) throw new ApiError(409, `Rooms for ${r.hotelName} (${r.roomType}) were just booked. Please adjust your selection.`);
      heldRooms.push(r);
    }

    for (const t of quote.transportItems) {
      const updatedTr = await Transport.findOneAndUpdate(
        { _id: t.transport, isActive: true, availableUnits: { $gte: t.quantity } },
        { $inc: { availableUnits: -t.quantity } },
        opts
      );
      if (!updatedTr) throw new ApiError(409, `${t.name} was just booked by someone else. Please adjust quantity.`);
      heldTransports.push(t);
    }
  } catch (err) {
    if (!session) {
      if (heldPkg) {
        await Package.updateOne({ _id: quote.pkg._id }, { $inc: { availableSeats: quote.totalGuests } }).catch(() => {});
      }
      for (const r of heldRooms) {
        await Room.updateOne({ _id: r.room }, { $inc: { availableRooms: r.roomsRequested } }).catch(() => {});
      }
      for (const t of heldTransports) {
        await Transport.updateOne({ _id: t.transport }, { $inc: { availableUnits: t.quantity } }).catch(() => {});
      }
    }
    throw err;
  }
};

export const releaseBookingInventory = async (booking, session = null) => {
  if (!booking.inventoryHeld) return;
  const opts = session ? { session } : {};
  if (booking.package) {
    await Package.updateOne({ _id: booking.package }, { $inc: { availableSeats: booking.passengers.totalGuests } }, opts);
  }
  for (const r of booking.rooms) {
    if (r.room) await Room.updateOne({ _id: r.room }, { $inc: { availableRooms: r.roomsRequested } }, opts);
  }
  for (const t of booking.transports) {
    if (t.transport) await Transport.updateOne({ _id: t.transport }, { $inc: { availableUnits: t.quantity } }, opts);
  }
  booking.inventoryHeld = false;
};

export const createBooking = async (userId, input) => {
  const quote = await validateAndQuote(input);

  const runWithInventory = async (session = null) => {
    await holdInventoryAtomic(quote, session);
    const opts = session ? { session } : {};
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const [booking] = await Booking.create(
          [
            {
              bookingId: generateBookingId(),
              bookingType: quote.pkg
                ? 'package'
                : quote.roomItems.length && quote.transportItems.length
                  ? 'combined'
                  : quote.roomItems.length
                    ? 'hotel'
                    : 'transport',
              user: userId,
              package: quote.pkg?._id,
              packageSnapshot: quote.pkg
                ? {
                    title: quote.pkg.title,
                    slug: quote.pkg.slug,
                    destinationName: quote.pkg.destinationName || '',
                    durationDays: quote.pkg.durationDays,
                    durationNights: quote.pkg.durationNights,
                    coverImage: quote.pkg.coverImage || '',
                    cancellationPolicy: quote.pkg.cancellationPolicy || '',
                  }
                : undefined,
              rooms: quote.roomItems,
              transports: quote.transportItems,
              travelDate: quote.travelDate,
              passengers: quote.passengers,
              pricing: quote.pricing,
              status: 'payment_pending',
              statusHistory: [{ status: 'payment_pending', note: 'Booking created; awaiting payment', at: new Date() }],
              inventoryHeld: true,
            },
          ],
          opts
        );
        return booking;
      } catch (err) {
        if (err?.code === 11000 && String(err.message).includes('bookingId') && attempt < 4) continue;
        throw err;
      }
      }
    } catch (err) {
      if (!session) {
        if (quote.pkg) await Package.updateOne({ _id: quote.pkg._id }, { $inc: { availableSeats: quote.totalGuests } }).catch(() => {});
        for (const r of quote.roomItems) await Room.updateOne({ _id: r.room }, { $inc: { availableRooms: r.roomsRequested } }).catch(() => {});
        for (const t of quote.transportItems) await Transport.updateOne({ _id: t.transport }, { $inc: { availableUnits: t.quantity } }).catch(() => {});
      }
      throw err;
    }
    throw new ApiError(500, 'Could not generate unique booking ID');
  };

  if (await supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      session.startTransaction();
      const booking = await runWithInventory(session);
      await session.commitTransaction();
      return booking;
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  }

  return runWithInventory(null);
};

export const CANCELABLE_STATUSES = ['pending', 'payment_pending', 'confirmed'];

export const cancelBookingByActor = async (booking, actorRole, reason) => {
  if (!CANCELABLE_STATUSES.includes(booking.status)) {
    throw new ApiError(409, `A ${booking.status.replace('_', ' ')} booking cannot be cancelled`);
  }

  const perform = async (session = null) => {
    const fresh = await Booking.findById(booking._id).session(session || null);
    if (!CANCELABLE_STATUSES.includes(fresh.status)) {
      throw new ApiError(409, `A ${fresh.status.replace('_', ' ')} booking cannot be cancelled`);
    }
    const nextStatus = fresh.status === 'confirmed' ? 'refund_pending' : 'cancelled';
    if (nextStatus === 'cancelled' || nextStatus === 'refund_pending') {
      await releaseBookingInventory(fresh, session);
    }
    fresh.status = nextStatus;
    fresh.cancellation = { reason, cancelledBy: actorRole === 'admin' ? 'admin' : 'customer', cancelledAt: new Date() };
    fresh.statusHistory.push({ status: nextStatus, note: reason || 'Booking cancelled', at: new Date() });
    await fresh.save({ session: session || undefined });
    return fresh;
  };

  if (await supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      session.startTransaction();
      const updated = await perform(session);
      await session.commitTransaction();
      return updated;
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  }
  return perform(null);
};

const ADMIN_ALLOWED_TRANSITIONS = {
  pending: ['payment_pending', 'confirmed', 'cancelled'],
  payment_pending: ['pending', 'confirmed', 'cancelled'],
  confirmed: ['refund_pending', 'cancelled'],
  refund_pending: ['refunded', 'confirmed'],
  cancelled: [],
  refunded: [],
};

export const updateBookingStatusByAdmin = async (booking, status, note = '') => {
  if (!BOOKING_STATUSES.includes(status)) throw new ApiError(400, 'Invalid booking status');
  const allowed = ADMIN_ALLOWED_TRANSITIONS[booking.status] || [];
  if (booking.status !== status && !allowed.includes(status)) {
    throw new ApiError(409, `Cannot transition booking from ${booking.status} to ${status}`);
  }

  const perform = async (session = null) => {
    const fresh = await Booking.findById(booking._id).session(session || null);
    if (booking.status !== status && !(ADMIN_ALLOWED_TRANSITIONS[fresh.status] || []).includes(status)) {
      throw new ApiError(409, `Cannot transition booking from ${fresh.status} to ${status}`);
    }
    if ((status === 'cancelled' || status === 'refund_pending') && fresh.inventoryHeld) {
      await releaseBookingInventory(fresh, session);
    }
    fresh.status = status;
    fresh.statusHistory.push({ status, note: note || `Status updated to ${status}`, at: new Date() });
    await fresh.save({ session: session || undefined });
    return fresh;
  };

  if (await supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      session.startTransaction();
      const updated = await perform(session);
      await session.commitTransaction();
      return updated;
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  }
  return perform(null);
};
