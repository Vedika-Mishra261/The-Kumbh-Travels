import { asyncHandler } from '../utils/asyncHandler.js';
import {
  listAdminTransportBookings,
  listMyTransportBookings,
} from '../services/transportBooking.service.js';

export const adminListTransportBookings = asyncHandler(async (req, res) => {
  const data = await listAdminTransportBookings(req.validated?.query || req.query);
  res.json({ success: true, data });
});

export const myTransportBookings = asyncHandler(async (req, res) => {
  const data = await listMyTransportBookings(req.user._id, req.validated?.query || req.query);
  res.json({ success: true, data });
});
