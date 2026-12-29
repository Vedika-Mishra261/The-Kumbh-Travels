import Driver from '../models/Driver.model.js';
import Vehicle from '../models/Vehicle.model.js';
import TravelSchedule from '../models/TravelSchedule.model.js';
import TransportBooking from '../models/TransportBooking.model.js';
import { ApiError } from '../utils/ApiError.js';
import { todayUTC } from './fleet.constants.js';
import { buildPagination, paginationMeta, escapeRegex } from '../validators/fleetCommon.js';

const normalizeLicenseExpiry = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new ApiError(400, 'Enter a valid license expiry date');
  if (d.getTime() < todayUTC().getTime()) {
    throw new ApiError(400, 'License expiry date cannot be in the past');
  }
  return d;
};

export const listDriversAdmin = async (query) => {
  const { page, limit, skip } = buildPagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ fullName: rx }, { phone: rx }, { licenseNumber: rx }, { city: rx }];
  }

  const [items, total, statusGroups, activeCount, allCount] = await Promise.all([
    Driver.find(filter).sort({ fullName: 1 }).skip(skip).limit(limit).lean(),
    Driver.countDocuments(filter),
    Driver.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Driver.countDocuments({ isActive: true }),
    Driver.countDocuments({}),
  ]);

  const byStatus = { available: 0, on_trip: 0, off_duty: 0, suspended: 0 };
  for (const g of statusGroups) byStatus[g._id] = g.count;

  return {
    drivers: items,
    pagination: paginationMeta(page, limit, total),
    stats: { total: allCount, active: activeCount, byStatus },
  };
};

export const getDriverByIdAdmin = async (id) => {
  const driver = await Driver.findById(id).lean();
  if (!driver) throw new ApiError(404, 'Driver not found');
  return driver;
};

export const createDriver = async (body) => {
  const licenseNumber = body.licenseNumber.trim().toUpperCase();
  const exists = await Driver.exists({ licenseNumber });
  if (exists) throw new ApiError(409, `A driver with license number "${licenseNumber}" already exists`);
  const licenseExpiry = normalizeLicenseExpiry(body.licenseExpiry);
  const driver = await Driver.create({ ...body, licenseNumber, licenseExpiry });
  return driver.toObject();
};

export const updateDriver = async (id, body) => {
  const driver = await Driver.findById(id);
  if (!driver) throw new ApiError(404, 'Driver not found');

  const updates = { ...body };
  if (body.licenseNumber !== undefined) {
    const nextLic = body.licenseNumber.trim().toUpperCase();
    if (nextLic !== driver.licenseNumber) {
      const dup = await Driver.exists({ licenseNumber: nextLic, _id: { $ne: id } });
      if (dup) throw new ApiError(409, `A driver with license number "${nextLic}" already exists`);
    }
    updates.licenseNumber = nextLic;
  }
  if (body.licenseExpiry !== undefined) {
    updates.licenseExpiry = normalizeLicenseExpiry(body.licenseExpiry);
  }
  Object.assign(driver, updates);
  await driver.save();
  return driver.toObject();
};

export const deleteDriver = async (id) => {
  const driver = await Driver.findById(id);
  if (!driver) throw new ApiError(404, 'Driver not found');

  const [vehicleRefs, scheduleRefs, bookingRefs] = await Promise.all([
    Vehicle.countDocuments({ defaultDriver: id }),
    TravelSchedule.countDocuments({ driver: id }),
    TransportBooking.countDocuments({ driver: id, status: { $in: ['hold', 'payment_pending', 'confirmed'] } }),
  ]);

  if (bookingRefs > 0) {
    throw new ApiError(409, 'Cannot delete a driver assigned to active transport bookings. Deactivate the driver profile instead.');
  }
  if (vehicleRefs > 0 || scheduleRefs > 0) {
    throw new ApiError(
      409,
      `Cannot delete driver "${driver.fullName}": referenced by ${vehicleRefs} vehicle default assignment(s) and ${scheduleRefs} schedule(s). Unassign first or set isActive to false.`
    );
  }

  await driver.deleteOne();
  return { deleted: true, id };
};
