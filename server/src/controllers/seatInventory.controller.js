import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import TravelSchedule from '../models/TravelSchedule.model.js';
import {
  listSeatInventoriesAdmin,
  getSeatInventoryAdminById,
  syncScheduleInventories,
  adminBlockUnblockSeats,
} from '../services/seatInventory.service.js';

export const listSeatInventories = asyncHandler(async (req, res) => {
  const data = await listSeatInventoriesAdmin(req.validated?.query || req.query);
  res.json({ success: true, data });
});

export const getSeatInventory = asyncHandler(async (req, res) => {
  const inventory = await getSeatInventoryAdminById(req.params.id);
  res.json({ success: true, data: { inventory } });
});

export const syncSeatInventory = asyncHandler(async (req, res) => {
  const schedule = await TravelSchedule.findById(req.validated.body.scheduleId);
  if (!schedule) throw new ApiError(404, 'Schedule not found');
  const result = await syncScheduleInventories(schedule);
  res.json({ success: true, message: 'Seat inventory synchronized', data: result });
});

export const updateSeatInventorySeats = asyncHandler(async (req, res) => {
  const data = await adminBlockUnblockSeats({
    inventoryId: req.params.id,
    seatNumbers: req.validated.body.seatNumbers,
    action: req.validated.body.action,
  });
  res.json({
    success: true,
    message: req.validated.body.action === 'block' ? 'Selected seats blocked' : 'Selected seats unblocked',
    data,
  });
});
