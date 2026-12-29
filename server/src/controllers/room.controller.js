import Room from '../models/Room.model.js';
import Hotel from '../models/Hotel.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listRooms = asyncHandler(async (req, res) => {
  const admin = req.query.admin === 'true' && req.user?.role === 'admin';
  const filter = {};
  if (!admin) filter.isActive = true;
  if (req.query.hotel) filter.hotel = req.query.hotel;
  const rooms = await Room.find(filter).populate('hotel', 'name city checkInTime checkOutTime isActive').sort({ pricePerNight: 1 });
  res.json({ success: true, data: { rooms } });
});

export const createRoom = asyncHandler(async (req, res) => {
  const { hotel, availableRooms, totalRooms } = req.validated.body;
  const h = await Hotel.findById(hotel);
  if (!h) throw new ApiError(400, 'Invalid hotel');
  if (availableRooms > totalRooms) throw new ApiError(400, 'availableRooms cannot exceed totalRooms');
  const room = await Room.create(req.validated.body);
  res.status(201).json({ success: true, data: { room } });
});

export const updateRoom = asyncHandler(async (req, res) => {
  const current = await Room.findById(req.validated.params.id);
  if (!current) throw new ApiError(404, 'Room not found');
  const total = req.validated.body.totalRooms ?? current.totalRooms;
  const available = req.validated.body.availableRooms ?? current.availableRooms;
  if (available > total) throw new ApiError(400, 'availableRooms cannot exceed totalRooms');
  if (req.validated.body.hotel) {
    const h = await Hotel.findById(req.validated.body.hotel);
    if (!h) throw new ApiError(400, 'Invalid hotel');
  }
  Object.assign(current, req.validated.body);
  await current.save();
  res.json({ success: true, data: { room: current } });
});

export const deleteRoom = asyncHandler(async (req, res) => {
  const room = await Room.findByIdAndDelete(req.params.id);
  if (!room) throw new ApiError(404, 'Room not found');
  res.json({ success: true, message: 'Room deleted' });
});
