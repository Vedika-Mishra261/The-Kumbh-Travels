import Destination from '../models/Destination.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listDestinations = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.active !== 'all') filter.isActive = true;
  const items = await Destination.find(filter).sort({ name: 1 });
  res.json({ success: true, data: { destinations: items } });
});

export const createDestination = asyncHandler(async (req, res) => {
  const exists = await Destination.findOne({ $or: [{ slug: req.validated.body.slug }, { name: req.validated.body.name }] });
  if (exists) throw new ApiError(409, 'Destination already exists');
  const dest = await Destination.create(req.validated.body);
  res.status(201).json({ success: true, data: { destination: dest } });
});

export const updateDestination = asyncHandler(async (req, res) => {
  const dest = await Destination.findByIdAndUpdate(req.validated.params.id, req.validated.body, { new: true, runValidators: true });
  if (!dest) throw new ApiError(404, 'Destination not found');
  res.json({ success: true, data: { destination: dest } });
});

export const deleteDestination = asyncHandler(async (req, res) => {
  const dest = await Destination.findByIdAndDelete(req.params.id);
  if (!dest) throw new ApiError(404, 'Destination not found');
  res.json({ success: true, message: 'Destination deleted' });
});
