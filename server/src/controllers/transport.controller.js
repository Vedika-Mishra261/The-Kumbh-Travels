import Transport from '../models/Transport.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const dateInRange = (date, day) => {
  const start = new Date(day); start.setHours(0, 0, 0, 0);
  const end = new Date(day); end.setHours(23, 59, 59, 999);
  return new Date(date) >= start && new Date(date) <= end;
};

export const listTransports = asyncHandler(async (req, res) => {
  const admin = req.query.admin === 'true' && req.user?.role === 'admin';
  const filter = {};
  if (!admin) filter.isActive = true;
  if (req.query.type) filter.type = req.query.type;
  if (req.query.pickup) filter.pickupLocation = new RegExp(req.query.pickup, 'i');
  if (req.query.drop) filter.dropLocation = new RegExp(req.query.drop, 'i');
  if (req.query.search) {
    const rx = new RegExp(req.query.search, 'i');
    filter.$or = [{ name: rx }, { pickupLocation: rx }, { dropLocation: rx }];
  }
  const items = await Transport.find(filter).sort({ price: 1 });

  const passengers = req.query.passengers ? Number(req.query.passengers) : null;
  const date = req.query.date ? new Date(req.query.date) : null;

  const enriched = items.map((doc) => {
    const t = doc.toObject();
    const reasons = [];
    if (t.availableUnits < 1) reasons.push('No units available');
    if (passengers && t.passengerCapacity < passengers) reasons.push(`Capacity ${t.passengerCapacity} < ${passengers} passengers`);
    if (date && !Number.isNaN(date.getTime())) {
      const hasDate = (t.availableDates || []).some((d) => dateInRange(d, date));
      if (!hasDate) reasons.push('Not operating on selected date');
    }
    return { ...t, available: reasons.length === 0, availabilityReason: reasons[0] || null };
  });

  const filtered = req.query.availableOnly === 'true' ? enriched.filter((t) => t.available) : enriched;
  res.json({ success: true, data: { transports: filtered } });
});

export const createTransport = asyncHandler(async (req, res) => {
  const body = { ...req.validated.body };
  if (body.availableUnits > body.totalUnits) throw new ApiError(400, 'availableUnits cannot exceed totalUnits');
  body.availableDates = (body.availableDates || []).map((d) => new Date(d));
  const item = await Transport.create(body);
  res.status(201).json({ success: true, data: { transport: item } });
});

export const updateTransport = asyncHandler(async (req, res) => {
  const current = await Transport.findById(req.validated.params.id);
  if (!current) throw new ApiError(404, 'Transport service not found');
  const total = req.validated.body.totalUnits ?? current.totalUnits;
  const available = req.validated.body.availableUnits ?? current.availableUnits;
  if (available > total) throw new ApiError(400, 'availableUnits cannot exceed totalUnits');
  const updates = { ...req.validated.body };
  if (updates.availableDates) updates.availableDates = updates.availableDates.map((d) => new Date(d));
  Object.assign(current, updates);
  await current.save();
  res.json({ success: true, data: { transport: current } });
});

export const deleteTransport = asyncHandler(async (req, res) => {
  const item = await Transport.findByIdAndDelete(req.params.id);
  if (!item) throw new ApiError(404, 'Transport service not found');
  res.json({ success: true, message: 'Transport service deleted' });
});

export const verifyTransportSelection = asyncHandler(async (req, res) => {
  const { transportId, date, passengers = 1, quantity = 1 } = req.body || {};
  const t = await Transport.findOne({ _id: transportId, isActive: true });
  if (!t) throw new ApiError(404, 'Transport service not found or inactive');

  const travelDate = new Date(date);
  if (Number.isNaN(travelDate.getTime())) throw new ApiError(400, 'Valid travel date is required');
  const qty = Number(quantity);
  const pax = Number(passengers);
  if (!Number.isInteger(qty) || qty < 1 || !Number.isInteger(pax) || pax < 1) {
    throw new ApiError(400, 'Quantity and passengers must be positive integers');
  }

  const hasDate = (t.availableDates || []).some((d) => dateInRange(d, travelDate));
  const unitsNeeded = qty; // quantity means seats (per_seat) or vehicles (per_vehicle)
  const capacityOk = t.pricingType === 'per_vehicle' ? pax <= t.passengerCapacity * qty : true;
  const available = hasDate && t.availableUnits >= unitsNeeded && capacityOk;

  const reason = !available
    ? !hasDate
      ? 'Service does not operate on the selected date'
      : t.availableUnits < unitsNeeded
        ? `Only ${t.availableUnits} unit(s) available`
        : 'Passenger count exceeds vehicle capacity'
    : null;

  const unitPrice = t.price * qty;
  res.json({
    success: true,
    data: {
      available,
      reason,
      pricingType: t.pricingType,
      price: t.price,
      quantity: qty,
      passengers: pax,
      totalAmount: available ? unitPrice : 0,
      pickupLocation: t.pickupLocation,
      dropLocation: t.dropLocation,
      name: t.name,
    },
  });
});
