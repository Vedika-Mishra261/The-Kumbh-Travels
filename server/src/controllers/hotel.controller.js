import Hotel from '../models/Hotel.model.js';
import Room from '../models/Room.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listHotels = asyncHandler(async (req, res) => {
  const admin = req.query.admin === 'true' && req.user?.role === 'admin';
  const filter = {};
  if (!admin) filter.isActive = true;
  if (req.query.city) filter.city = new RegExp(req.query.city, 'i');
  if (req.query.facility) filter.facilities = new RegExp(req.query.facility, 'i');
  if (req.query.search) {
    const rx = new RegExp(req.query.search, 'i');
    filter.$or = [{ name: rx }, { city: rx }, { area: rx }, { description: rx }];
  }

  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || '12', 10)));
  const [hotels, total] = await Promise.all([
    Hotel.find(filter).sort({ isSample: 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Hotel.countDocuments(filter),
  ]);

  const hotelIds = hotels.map((h) => h._id);
  const rooms = await Room.find({ hotel: { $in: hotelIds }, isActive: true, availableRooms: { $gt: 0 } }).lean();
  const roomsByHotel = new Map();
  rooms.forEach((r) => {
    const key = r.hotel.toString();
    if (!roomsByHotel.has(key)) roomsByHotel.set(key, []);
    roomsByHotel.get(key).push(r);
  });

  const enriched = hotels.map((h) => {
    const hr = roomsByHotel.get(h._id.toString()) || [];
    const prices = hr.map((r) => r.pricePerNight);
    return {
      ...h,
      startingPrice: prices.length ? Math.min(...prices) : null,
      availableRoomsCount: hr.reduce((sum, r) => sum + r.availableRooms, 0),
      availableRoomTypes: hr.length,
    };
  });

  res.json({ success: true, data: { hotels: enriched, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
});

export const getHotelBySlug = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findOne({ slug: req.params.slug });
  if (!hotel || (!hotel.isActive && req.user?.role !== 'admin')) throw new ApiError(404, 'Hotel not found');
  const roomFilter = { hotel: hotel._id };
  if (req.user?.role !== 'admin') roomFilter.isActive = true;
  const rooms = await Room.find(roomFilter).sort({ pricePerNight: 1 });
  res.json({ success: true, data: { hotel, rooms } });
});

export const createHotel = asyncHandler(async (req, res) => {
  const exists = await Hotel.findOne({ slug: req.validated.body.slug });
  if (exists) throw new ApiError(409, 'Hotel slug already exists');
  const hotel = await Hotel.create(req.validated.body);
  res.status(201).json({ success: true, data: { hotel } });
});

export const updateHotel = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findByIdAndUpdate(req.validated.params.id, req.validated.body, { new: true, runValidators: true });
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  res.json({ success: true, data: { hotel } });
});

export const deleteHotel = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findByIdAndDelete(req.params.id);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  await Room.deleteMany({ hotel: hotel._id });
  res.json({ success: true, message: 'Hotel and its rooms deleted' });
});

export const checkRoomAvailability = asyncHandler(async (req, res) => {
  const { hotelId, roomId, checkIn, checkOut, roomsRequested = 1, guests = 2 } = req.body || {};
  const checkInDate = new Date(checkIn);
  const checkOutDate = new Date(checkOut);
  if (Number.isNaN(checkInDate.getTime()) || Number.isNaN(checkOutDate.getTime()) || checkOutDate <= checkInDate) {
    throw new ApiError(400, 'Valid check-in and check-out dates are required (check-out must be after check-in)');
  }
  const nights = Math.ceil((checkOutDate - checkInDate) / (1000 * 60 * 60 * 24));
  const roomCount = Number(roomsRequested);
  const guestCount = Number(guests);
  if (!Number.isInteger(roomCount) || roomCount < 1 || !Number.isInteger(guestCount) || guestCount < 1) {
    throw new ApiError(400, 'Rooms and guests must be positive integers');
  }

  const hotel = await Hotel.findOne({ _id: hotelId, isActive: true });
  if (!hotel) throw new ApiError(400, 'Hotel is not available');

  const room = await Room.findOne({ _id: roomId, hotel: hotel._id, isActive: true });
  if (!room) throw new ApiError(404, 'Room type not found or unavailable');

  const available = room.availableRooms >= roomCount && guestCount <= room.maxGuests * roomCount;
  const totalAmount = available ? room.pricePerNight * roomCount * nights : 0;
  res.json({
    success: true,
    data: {
      available,
      reason: !available
        ? room.availableRooms < roomCount
          ? `Only ${room.availableRooms} room(s) currently available`
          : `Maximum ${room.maxGuests} guest(s) per room`
        : null,
      nights,
      roomsRequested: roomCount,
      pricePerNight: room.pricePerNight,
      totalAmount,
      checkInTime: hotel.checkInTime,
      checkOutTime: hotel.checkOutTime,
      hotelName: hotel.name,
      roomType: room.type,
    },
  });
});
