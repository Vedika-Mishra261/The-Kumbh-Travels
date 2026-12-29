import Package from '../models/Package.model.js';
import Destination from '../models/Destination.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const buildPackageFilter = (query, { admin = false } = {}) => {
  const filter = {};
  if (!admin) filter.isActive = true;
  if (admin && query.active === 'true') filter.isActive = true;
  if (admin && query.active === 'false') filter.isActive = false;
  if (query.category) filter.category = query.category;
  if (query.destination) filter.destination = query.destination;
  if (query.destinationName) filter.destinationName = new RegExp(query.destinationName, 'i');
  if (query.featured === 'true') filter.isFeatured = true;
  if (query.travellers && Number(query.travellers) > 0) filter.availableSeats = { $gte: Number(query.travellers) };
  if (query.minPrice || query.maxPrice) {
    filter.pricePerPerson = {};
    if (query.minPrice) filter.pricePerPerson.$gte = Number(query.minPrice);
    if (query.maxPrice) filter.pricePerPerson.$lte = Number(query.maxPrice);
  }
  if (query.date) {
    const d = new Date(query.date);
    if (!Number.isNaN(d.getTime())) {
      const start = new Date(d); start.setHours(0,0,0,0);
      const end = new Date(d); end.setHours(23,59,59,999);
      filter.availableDates = { $elemMatch: { $gte: start, $lte: end } };
    }
  }
  if (query.search) {
    const rx = new RegExp(query.search, 'i');
    filter.$or = [{ title: rx }, { description: rx }, { destinationName: rx }, { category: rx }];
  }
  return filter;
};

export const listPackages = asyncHandler(async (req, res) => {
  const admin = req.query.admin === 'true' && req.user?.role === 'admin';
  const filter = buildPackageFilter(req.query, { admin });
  const sortMap = { price_asc: { pricePerPerson: 1 }, price_desc: { pricePerPerson: -1 }, newest: { createdAt: -1 }, featured: { isFeatured: -1, createdAt: -1 }, top_rated: { averageRating: -1, reviewsCount: -1, isFeatured: -1 } };
  const sort = sortMap[req.query.sort] || { isFeatured: -1, createdAt: -1 };
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || '12', 10)));
  const [items, total] = await Promise.all([
    Package.find(filter).populate('destination', 'name slug state').sort(sort).skip((page - 1) * limit).limit(limit),
    Package.countDocuments(filter),
  ]);
  res.json({ success: true, data: { packages: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
});

export const getPackageBySlug = asyncHandler(async (req, res) => {
  const pkg = await Package.findOne({ slug: req.params.slug }).populate('destination', 'name slug state description image');
  if (!pkg || (!pkg.isActive && req.user?.role !== 'admin')) throw new ApiError(404, 'Package not found');
  res.json({ success: true, data: { package: pkg } });
});

export const getPackageById = asyncHandler(async (req, res) => {
  const pkg = await Package.findById(req.params.id).populate('destination', 'name slug state');
  if (!pkg) throw new ApiError(404, 'Package not found');
  res.json({ success: true, data: { package: pkg } });
});

export const createPackage = asyncHandler(async (req, res) => {
  const dest = await Destination.findById(req.validated.body.destination);
  if (!dest) throw new ApiError(400, 'Invalid destination');
  const exists = await Package.findOne({ slug: req.validated.body.slug });
  if (exists) throw new ApiError(409, 'Package slug already exists');
  const payload = { ...req.validated.body, destinationName: dest.name };
  if (payload.availableSeats > payload.totalSeats) throw new ApiError(400, 'availableSeats cannot exceed totalSeats');
  payload.availableDates = (payload.availableDates || []).map((d) => new Date(d));
  const pkg = await Package.create(payload);
  res.status(201).json({ success: true, data: { package: pkg } });
});

export const updatePackage = asyncHandler(async (req, res) => {
  const updates = { ...req.validated.body };
  if (updates.destination) {
    const dest = await Destination.findById(updates.destination);
    if (!dest) throw new ApiError(400, 'Invalid destination');
    updates.destinationName = dest.name;
  }
  if (updates.availableDates) updates.availableDates = updates.availableDates.map((d) => new Date(d));
  if (updates.totalSeats !== undefined && updates.availableSeats !== undefined && updates.availableSeats > updates.totalSeats) {
    throw new ApiError(400, 'availableSeats cannot exceed totalSeats');
  }
  const pkg = await Package.findByIdAndUpdate(req.validated.params.id, updates, { new: true, runValidators: true });
  if (!pkg) throw new ApiError(404, 'Package not found');
  res.json({ success: true, data: { package: pkg } });
});

export const deletePackage = asyncHandler(async (req, res) => {
  const pkg = await Package.findByIdAndDelete(req.params.id);
  if (!pkg) throw new ApiError(404, 'Package not found');
  res.json({ success: true, message: 'Package deleted' });
});
