import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import {
  listPublicVehicles,
  listVehiclesAdmin,
  getVehicleById,
  createVehicle,
  updateVehicle,
  setVehicleAvailability,
  deleteVehicle,
  addVehicleImages,
  removeVehicleImage,
} from '../services/vehicle.service.js';

export const listVehicles = asyncHandler(async (req, res) => {
  const isAdminQuery = req.query.admin === 'true' && req.user?.role === 'admin';
  const data = isAdminQuery
    ? await listVehiclesAdmin(req.validated?.query || req.query)
    : await listPublicVehicles(req.validated?.query || req.query);
  res.json({ success: true, data });
});

export const listVehiclesAdminHandler = asyncHandler(async (req, res) => {
  const data = await listVehiclesAdmin(req.validated?.query || req.query);
  res.json({ success: true, data });
});

export const getVehicle = asyncHandler(async (req, res) => {
  const isAdmin = req.user?.role === 'admin';
  const vehicle = await getVehicleById(req.params.id, { admin: isAdmin });
  res.json({ success: true, data: { vehicle } });
});

export const createVehicleHandler = asyncHandler(async (req, res) => {
  const vehicle = await createVehicle(req.validated.body);
  res.status(201).json({ success: true, data: { vehicle } });
});

export const updateVehicleHandler = asyncHandler(async (req, res) => {
  const vehicle = await updateVehicle(req.params.id, req.validated.body);
  res.json({ success: true, data: { vehicle } });
});

export const setVehicleAvailabilityHandler = asyncHandler(async (req, res) => {
  const { vehicle, warning } = await setVehicleAvailability(req.params.id, req.validated.body.availabilityStatus);
  res.json({ success: true, message: warning || `Vehicle availability updated to ${vehicle.availabilityStatus}`, data: { vehicle, warning } });
});

export const deleteVehicleHandler = asyncHandler(async (req, res) => {
  const result = await deleteVehicle(req.params.id);
  res.json({ success: true, message: 'Vehicle deleted', data: result });
});

export const addVehicleImagesHandler = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) throw new ApiError(400, 'Upload at least one image file');
  const vehicle = await addVehicleImages(req.params.id, req.files);
  res.status(201).json({ success: true, data: { vehicle } });
});

export const removeVehicleImageHandler = asyncHandler(async (req, res) => {
  const { vehicle, fileRemoved } = await removeVehicleImage(req.params.id, req.validated.body.url);
  res.json({ success: true, message: 'Image removed from vehicle', data: { vehicle, fileRemoved } });
});
