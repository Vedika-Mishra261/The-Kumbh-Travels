import { asyncHandler } from '../utils/asyncHandler.js';
import {
  listDriversAdmin,
  getDriverByIdAdmin,
  createDriver,
  updateDriver,
  deleteDriver,
} from '../services/driver.service.js';

export const listDrivers = asyncHandler(async (req, res) => {
  const data = await listDriversAdmin(req.validated?.query || req.query);
  res.json({ success: true, data });
});

export const getDriver = asyncHandler(async (req, res) => {
  const driver = await getDriverByIdAdmin(req.params.id);
  res.json({ success: true, data: { driver } });
});

export const createDriverHandler = asyncHandler(async (req, res) => {
  const driver = await createDriver(req.validated.body);
  res.status(201).json({ success: true, data: { driver } });
});

export const updateDriverHandler = asyncHandler(async (req, res) => {
  const driver = await updateDriver(req.params.id, req.validated.body);
  res.json({ success: true, data: { driver } });
});

export const deleteDriverHandler = asyncHandler(async (req, res) => {
  const result = await deleteDriver(req.params.id);
  res.json({ success: true, message: 'Driver deleted', data: result });
});
