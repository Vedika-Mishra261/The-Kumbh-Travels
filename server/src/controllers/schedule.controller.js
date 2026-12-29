import { asyncHandler } from '../utils/asyncHandler.js';
import {
  listPublicSchedules,
  listAdminSchedules,
  getScheduleById,
  createSchedule,
  updateSchedule,
  deleteSchedule,
} from '../services/schedule.service.js';
import { getScheduleSeatMap } from '../services/seatInventory.service.js';

export const listSchedulesPublic = asyncHandler(async (req, res) => {
  const data = await listPublicSchedules(req.validated?.query || req.query);
  res.json({ success: true, data });
});

export const listSchedulesAdmin = asyncHandler(async (req, res) => {
  const data = await listAdminSchedules(req.validated?.query || req.query);
  res.json({ success: true, data });
});

export const getSchedule = asyncHandler(async (req, res) => {
  const schedule = await getScheduleById(req.params.id, { admin: req.user?.role === 'admin' });
  res.json({ success: true, data: { schedule } });
});

export const getScheduleSeats = asyncHandler(async (req, res) => {
  const isAdmin = req.user?.role === 'admin';
  const data = await getScheduleSeatMap({
    scheduleId: req.params.id,
    dateStr: req.validated?.query?.date || req.query.date,
    isAdmin,
  });
  res.json({ success: true, data });
});

export const createScheduleHandler = asyncHandler(async (req, res) => {
  const schedule = await createSchedule(req.validated.body);
  res.status(201).json({ success: true, data: { schedule } });
});

export const updateScheduleHandler = asyncHandler(async (req, res) => {
  const schedule = await updateSchedule(req.params.id, req.validated.body);
  res.json({ success: true, data: { schedule } });
});

export const deleteScheduleHandler = asyncHandler(async (req, res) => {
  const result = await deleteSchedule(req.params.id);
  res.json({ success: true, message: 'Schedule deleted', data: result });
});
