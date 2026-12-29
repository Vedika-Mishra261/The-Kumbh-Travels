import Vehicle from '../models/Vehicle.model.js';
import Driver from '../models/Driver.model.js';
import TransportOperator from '../models/TransportOperator.model.js';
import TransportRoute from '../models/Route.model.js';
import TravelSchedule from '../models/TravelSchedule.model.js';
import SeatInventory from '../models/SeatInventory.model.js';
import TransportBooking from '../models/TransportBooking.model.js';
import { ApiError } from '../utils/ApiError.js';
import { generateSeatTemplate, resolveBusLayout } from '../utils/seatTemplate.js';
import {
  defaultPricingMode,
  normalizeDayList,
  formatDayKey,
  todayUTC,
  isBusType,
} from './fleet.constants.js';
import { syncScheduleInventories } from './seatInventory.service.js';
import { writeUploadedBuffers, cleanupUnreferencedLocalImages, isImageReferenced } from './uploads.service.js';
import { unlinkLocalUpload } from '../config/uploads.js';
import { buildPagination, paginationMeta, escapeRegex } from '../validators/fleetCommon.js';

const sanitizePublicVehicle = (v) => {
  if (!v) return v;
  const { defaultDriver, operator, ...rest } = v;
  return {
    ...rest,
    operator:
      operator && typeof operator === 'object'
        ? { _id: operator._id, name: operator.name, code: operator.code }
        : operator,
    defaultDriverName: defaultDriver && typeof defaultDriver === 'object' ? defaultDriver.fullName || '' : '',
  };
};

const assertDateConsistency = (availableDates, blockedDates) => {
  if (availableDates.length) {
    const blockedSet = new Set(blockedDates.map((d) => d.getTime()));
    const overlap = availableDates.find((d) => blockedSet.has(d.getTime()));
    if (overlap) {
      throw new ApiError(400, `Date ${formatDayKey(overlap)} cannot be in both availableDates and blockedDates`);
    }
  }
};

const buildVehicleFields = (data, existing = null) => {
  const type = data.type ?? existing?.type;
  const seatingCapacity = Number(data.seatingCapacity ?? existing?.seatingCapacity);
  const pricingMode = data.pricingMode ?? existing?.pricingMode ?? defaultPricingMode(type);
  const rawLayout = data.layout !== undefined ? data.layout : existing?.layout;
  const layout = resolveBusLayout(type, rawLayout);
  if (!isBusType(type) && (layout.left !== 1 || layout.right !== 1)) {
    layout.left = 1;
    layout.right = 1;
  }

  const seatTemplate = generateSeatTemplate({
    type,
    seatingCapacity,
    layout,
    existingTemplate: existing?.seatTemplate || [],
    seatPriceDeltas: data.seatPriceDeltas || {},
  });

  const basePricePerSeat = Math.round(Number(data.basePricePerSeat ?? existing?.basePricePerSeat ?? 0));
  const fullVehiclePrice = Math.round(Number(data.fullVehiclePrice ?? existing?.fullVehiclePrice ?? 0));
  if (pricingMode === 'per_seat' && basePricePerSeat <= 0) {
    throw new ApiError(400, 'basePricePerSeat must be greater than 0 when pricingMode is per_seat');
  }
  if (pricingMode === 'full_vehicle' && fullVehiclePrice <= 0) {
    throw new ApiError(400, 'fullVehiclePrice must be greater than 0 when pricingMode is full_vehicle');
  }

  const availableDates = normalizeDayList(data.availableDates !== undefined ? data.availableDates : existing?.availableDates || []);
  const blockedDates = normalizeDayList(data.blockedDates !== undefined ? data.blockedDates : existing?.blockedDates || []);
  if (!availableDates || !blockedDates) throw new ApiError(400, 'Invalid date value in availability dates');
  assertDateConsistency(availableDates, blockedDates);

  const serviceCategories = data.serviceCategories ?? existing?.serviceCategories ?? ['intercity'];

  return {
    layout,
    seatTemplate,
    pricingMode,
    basePricePerSeat,
    fullVehiclePrice,
    availableDates,
    blockedDates,
    serviceCategories,
  };
};

const assertVehicleRelations = async ({ operatorId, defaultDriverId, isActive, serviceCategories, scheduleRouteServiceTypes = [] }) => {
  const operatorDoc = await TransportOperator.findById(operatorId).lean();
  if (!operatorDoc) throw new ApiError(400, 'Selected transport operator does not exist');
  if (isActive && !operatorDoc.isActive) throw new ApiError(400, `Selected operator "${operatorDoc.name}" is inactive`);

  if (defaultDriverId) {
    const driverDoc = await Driver.findById(defaultDriverId).lean();
    if (!driverDoc) throw new ApiError(400, 'Selected default driver does not exist');
    if (isActive && (!driverDoc.isActive || driverDoc.status === 'suspended')) {
      throw new ApiError(400, 'Selected default driver is inactive or suspended');
    }
  }

  for (const st of scheduleRouteServiceTypes) {
    if (!serviceCategories.includes(st)) {
      throw new ApiError(400, `Vehicle service categories do not include "${st}" required by its schedules`);
    }
  }

  return operatorDoc;
};

export const listPublicVehicles = async (query) => {
  const { page, limit, skip } = buildPagination(query);
  const filter = { isActive: true, availabilityStatus: 'available' };
  if (query.type) filter.type = query.type;
  if (query.serviceCategory) filter.serviceCategories = query.serviceCategory;
  if (query.minCapacity) filter.seatingCapacity = { $gte: Number(query.minCapacity) };
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: rx }, { description: rx }, { amenities: rx }];
  }
  if (query.date) {
    const day = new Date(`${query.date}T00:00:00.000Z`);
    filter.blockedDates = { $nin: [day] };
    filter.$and = [{ $or: [{ availableDates: { $size: 0 } }, { availableDates: day }] }];
  }

  const [items, total] = await Promise.all([
    Vehicle.find(filter)
      .populate('operator', 'name code')
      .populate('defaultDriver', 'fullName')
      .sort({ type: 1, name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Vehicle.countDocuments(filter),
  ]);

  return {
    vehicles: items.map(sanitizePublicVehicle),
    pagination: paginationMeta(page, limit, total),
  };
};

export const listVehiclesAdmin = async (query) => {
  const { page, limit, skip } = buildPagination(query);
  const filter = {};
  if (query.type) filter.type = query.type;
  if (query.operator) filter.operator = query.operator;
  if (query.availabilityStatus) filter.availabilityStatus = query.availabilityStatus;
  if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.serviceCategory) filter.serviceCategories = query.serviceCategory;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: rx }, { registrationNumber: rx }];
  }

  const [items, total, statusGroups, activeCount, allCount] = await Promise.all([
    Vehicle.find(filter)
      .populate('operator', 'name code isActive phone')
      .populate('defaultDriver', 'fullName phone status isActive')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Vehicle.countDocuments(filter),
    Vehicle.aggregate([{ $group: { _id: '$availabilityStatus', count: { $sum: 1 } } }]),
    Vehicle.countDocuments({ isActive: true }),
    Vehicle.countDocuments({}),
  ]);

  const byStatus = { available: 0, maintenance: 0, out_of_service: 0 };
  for (const g of statusGroups) byStatus[g._id] = g.count;

  return {
    vehicles: items,
    pagination: paginationMeta(page, limit, total),
    stats: { total: allCount, active: activeCount, inactive: allCount - activeCount, byStatus },
  };
};

export const getVehicleById = async (id, { admin = false } = {}) => {
  const query = Vehicle.findById(id)
    .populate('operator', admin ? 'name code isActive phone city' : 'name code')
    .populate('defaultDriver', admin ? 'fullName phone status isActive' : 'fullName');
  const vehicle = await query.lean();
  if (!vehicle || (!vehicle.isActive && !admin)) throw new ApiError(404, 'Vehicle not found');
  return admin ? vehicle : sanitizePublicVehicle(vehicle);
};

export const createVehicle = async (body) => {
  const fields = buildVehicleFields(body, null);
  const isActive = body.isActive !== false;
  await assertVehicleRelations({
    operatorId: body.operator,
    defaultDriverId: body.defaultDriver || null,
    isActive,
    serviceCategories: fields.serviceCategories,
  });

  const operator = await TransportOperator.findById(body.operator).lean();
  const vehicle = await Vehicle.create({
    ...body,
    ...fields,
    operator: operator._id,
    defaultDriver: body.defaultDriver || null,
    registrationNumber: body.registrationNumber.trim().toUpperCase(),
    isActive,
  });

  const populated = await Vehicle.findById(vehicle._id)
    .populate('operator', 'name code isActive phone')
    .populate('defaultDriver', 'fullName phone status isActive')
    .lean();
  return populated;
};

export const updateVehicle = async (id, body) => {
  const vehicle = await Vehicle.findById(id);
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');

  const nextIsActive = body.isActive !== undefined ? body.isActive : vehicle.isActive;
  const nextOperatorId = (body.operator ?? vehicle.operator).toString();
  const nextDefaultDriver =
    body.defaultDriver !== undefined ? body.defaultDriver || null : vehicle.defaultDriver ? vehicle.defaultDriver.toString() : null;
  const fields = buildVehicleFields(body, vehicle.toObject());

  const linkedSchedules = await TravelSchedule.find({ vehicle: id }).lean();
  if (linkedSchedules.length && body.serviceCategories !== undefined) {
    const routeIds = [...new Set(linkedSchedules.map((s) => String(s.route)))];
    const routes = await TransportRoute.find({ _id: { $in: routeIds } }).select('serviceType').lean();
    for (const r of routes) {
      if (!fields.serviceCategories.includes(r.serviceType)) {
        throw new ApiError(400, `Cannot remove service category "${r.serviceType}": existing schedules on this vehicle use it`);
      }
    }
  }

  await assertVehicleRelations({
    operatorId: nextOperatorId,
    defaultDriverId: nextDefaultDriver,
    isActive: nextIsActive,
    serviceCategories: fields.serviceCategories,
  });

  const prevImages = [...(vehicle.images || [])];
  const assignable = [
    'name',
    'registrationNumber',
    'type',
    'operator',
    'defaultDriver',
    'seatingCapacity',
    'images',
    'amenities',
    'description',
    'modelYear',
    'availabilityStatus',
    'isActive',
    'isSample',
  ];
  for (const key of assignable) {
    if (body[key] !== undefined) {
      if (key === 'registrationNumber') vehicle[key] = String(body[key]).trim().toUpperCase();
      else if (key === 'defaultDriver') vehicle.defaultDriver = body.defaultDriver || null;
      else vehicle[key] = body[key];
    }
  }
  vehicle.operator = nextOperatorId;
  Object.assign(vehicle, fields);

  await vehicle.save();

  if (body.images !== undefined) {
    const removed = prevImages.filter((u) => !vehicle.images.includes(u));
    await cleanupUnreferencedLocalImages(removed);
  }

  const affectedSchedules = await TravelSchedule.find({ vehicle: id });
  for (const sched of affectedSchedules) {
    sched.operator = nextOperatorId;
    sched.vehicleSnapshot = {
      name: vehicle.name,
      registrationNumber: vehicle.registrationNumber,
      type: vehicle.type,
      seatingCapacity: vehicle.seatingCapacity,
    };
    sched.layoutVersion = (sched.layoutVersion || 1) + 1;
    await sched.save();
    await syncScheduleInventories(sched);
  }

  return Vehicle.findById(id)
    .populate('operator', 'name code isActive phone')
    .populate('defaultDriver', 'fullName phone status isActive')
    .lean();
};

export const setVehicleAvailability = async (id, availabilityStatus) => {
  const vehicle = await Vehicle.findById(id);
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');
  vehicle.availabilityStatus = availabilityStatus;
  await vehicle.save();

  let warning = '';
  if (availabilityStatus !== 'available') {
    const upcomingConfirmed = await TransportBooking.countDocuments({
      vehicle: id,
      status: 'confirmed',
      journeyDate: { $gte: todayUTC() },
    });
    if (upcomingConfirmed > 0) {
      warning = `${upcomingConfirmed} upcoming confirmed booking(s) exist for this vehicle. They were NOT cancelled automatically — contact travellers to arrange alternatives.`;
    }
  }
  return { vehicle: vehicle.toObject(), warning };
};

export const deleteVehicle = async (id) => {
  const vehicle = await Vehicle.findById(id);
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');

  const bookingCount = await TransportBooking.countDocuments({ vehicle: id });
  if (bookingCount > 0) {
    throw new ApiError(409, `Cannot delete vehicle "${vehicle.name}": ${bookingCount} transport booking(s) reference it. Set isActive to false instead.`);
  }

  const activeScheduleCount = await TravelSchedule.countDocuments({ vehicle: id, isActive: true });
  if (activeScheduleCount > 0) {
    throw new ApiError(409, `Deactivate the ${activeScheduleCount} active schedule(s) for this vehicle before deleting it.`);
  }

  const scheduleIds = await TravelSchedule.distinct('_id', { vehicle: id });
  if (scheduleIds.length) {
    await SeatInventory.deleteMany({ schedule: { $in: scheduleIds } });
    await TravelSchedule.deleteMany({ vehicle: id });
  }

  await vehicle.deleteOne();
  await cleanupUnreferencedLocalImages(vehicle.images || []);
  return { deleted: true, id, removedInactiveSchedules: scheduleIds.length };
};

export const addVehicleImages = async (id, files) => {
  const vehicle = await Vehicle.findById(id);
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');
  const maxAllowed = 8 - vehicle.images.length;
  if (files.length > maxAllowed) {
    throw new ApiError(400, `A vehicle can have at most 8 images (${vehicle.images.length} already attached). You can add up to ${Math.max(0, maxAllowed)}.`);
  }
  const saved = await writeUploadedBuffers(files);
  try {
    vehicle.images = [...vehicle.images, ...saved.map((s) => s.url)];
    await vehicle.save();
  } catch (err) {
    await cleanupUnreferencedLocalImages(saved.map((s) => s.url));
    throw err;
  }
  return vehicle.toObject();
};

export const removeVehicleImage = async (id, url) => {
  const vehicle = await Vehicle.findById(id);
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');
  if (!vehicle.images.includes(url)) throw new ApiError(400, 'This image is not attached to the vehicle');
  vehicle.images = vehicle.images.filter((u) => u !== url);
  await vehicle.save();
  let fileRemoved = false;
  if (!(await isImageReferenced(url))) {
    fileRemoved = await unlinkLocalUpload(url);
  }
  return { vehicle: vehicle.toObject(), fileRemoved };
};
