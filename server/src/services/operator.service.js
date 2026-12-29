import crypto from 'crypto';
import TransportOperator from '../models/TransportOperator.model.js';
import Vehicle from '../models/Vehicle.model.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPagination, paginationMeta, escapeRegex } from '../validators/fleetCommon.js';

const buildOperatorCode = async (name, preferred) => {
  if (preferred && String(preferred).trim()) {
    return String(preferred).trim().toUpperCase();
  }
  const initials = String(name || '')
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const base = (initials.length >= 2 ? initials.slice(0, 4) : 'OP').padEnd(2, 'X');
  for (let i = 0; i < 10; i++) {
    const candidate = i === 0 ? base : `${base}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
    if (candidate.length <= 20 && !(await TransportOperator.exists({ code: candidate }))) return candidate;
  }
  return `OP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
};

export const listOperatorsAdmin = async (query) => {
  const { page, limit, skip } = buildPagination(query);
  const filter = {};
  if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: rx }, { code: rx }, { city: rx }, { contactPerson: rx }, { phone: rx }];
  }

  const sort = query.sortBy === 'createdAt' ? { createdAt: -1 } : { name: 1 };
  const [items, total, activeCount, allCount] = await Promise.all([
    TransportOperator.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    TransportOperator.countDocuments(filter),
    TransportOperator.countDocuments({ isActive: true }),
    TransportOperator.countDocuments({}),
  ]);

  const ids = items.map((i) => i._id);
  const counts = ids.length
    ? await Vehicle.aggregate([{ $match: { operator: { $in: ids } } }, { $group: { _id: '$operator', count: { $sum: 1 } } }])
    : [];
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  return {
    operators: items.map((o) => ({ ...o, vehicleCount: countMap.get(String(o._id)) || 0 })),
    pagination: paginationMeta(page, limit, total),
    stats: { total: allCount, active: activeCount, inactive: allCount - activeCount },
  };
};

export const listActiveOperatorsForSelect = async () =>
  TransportOperator.find({ isActive: true }).select('name code city').sort({ name: 1 }).limit(200).lean();

export const getOperatorByIdAdmin = async (id) => {
  const operator = await TransportOperator.findById(id).lean();
  if (!operator) throw new ApiError(404, 'Operator not found');
  const vehicleCount = await Vehicle.countDocuments({ operator: id });
  return { ...operator, vehicleCount };
};

export const createOperator = async (body) => {
  const code = await buildOperatorCode(body.name, body.code);
  const exists = await TransportOperator.exists({ code });
  if (exists) throw new ApiError(409, `Operator code "${code}" is already in use`);
  const operator = await TransportOperator.create({ ...body, code });
  return { ...operator.toObject(), vehicleCount: 0 };
};

export const updateOperator = async (id, body) => {
  const operator = await TransportOperator.findById(id);
  if (!operator) throw new ApiError(404, 'Operator not found');

  if (body.code !== undefined && String(body.code).trim()) {
    const nextCode = String(body.code).trim().toUpperCase();
    if (nextCode !== operator.code) {
      const dup = await TransportOperator.exists({ code: nextCode, _id: { $ne: id } });
      if (dup) throw new ApiError(409, `Operator code "${nextCode}" is already in use`);
      operator.code = nextCode;
    }
  }

  const { code: _ignored, ...rest } = body;
  Object.assign(operator, rest);
  await operator.save();
  const vehicleCount = await Vehicle.countDocuments({ operator: id });
  return { ...operator.toObject(), vehicleCount };
};

export const deleteOperator = async (id) => {
  const operator = await TransportOperator.findById(id);
  if (!operator) throw new ApiError(404, 'Operator not found');
  const linkedVehicles = await Vehicle.countDocuments({ operator: id });
  if (linkedVehicles > 0) {
    throw new ApiError(409, `Cannot delete operator "${operator.name}": ${linkedVehicles} vehicle(s) belong to this operator. Reassign them first or deactivate the operator.`);
  }
  await operator.deleteOne();
  return { deleted: true, id };
};
