import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');

export const createHotelSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    slug: z.string().trim().min(2).max(140).toLowerCase(),
    city: z.string().trim().min(2).max(80),
    area: z.string().trim().max(120).optional().default(''),
    address: z.string().trim().max(300).optional().default(''),
    description: z.string().trim().max(2000).optional().default(''),
    images: z.array(z.string().trim().url()).optional().default([]),
    facilities: z.array(z.string().trim()).optional().default([]),
    checkInTime: z.string().trim().optional().default('12:00 PM'),
    checkOutTime: z.string().trim().optional().default('11:00 AM'),
    starRating: z.number().int().min(1).max(5).optional().default(3),
    isActive: z.boolean().optional(),
    isSample: z.boolean().optional(),
  }),
});

export const updateHotelSchema = z.object({
  params: z.object({ id: objectId }),
  body: createHotelSchema.shape.body.partial(),
});

export const createRoomSchema = z.object({
  body: z.object({
    hotel: objectId,
    type: z.string().trim().min(2).max(100),
    description: z.string().trim().max(1000).optional().default(''),
    pricePerNight: z.number().min(0),
    totalRooms: z.number().int().min(0),
    availableRooms: z.number().int().min(0),
    maxGuests: z.number().int().min(1),
    amenities: z.array(z.string().trim()).optional().default([]),
    images: z.array(z.string().trim().url()).optional().default([]),
    isActive: z.boolean().optional(),
    isSample: z.boolean().optional(),
  }),
});

export const updateRoomSchema = z.object({
  params: z.object({ id: objectId }),
  body: createRoomSchema.shape.body.partial(),
});

export const createTransportSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(150),
    type: z.enum(['bus', 'private_car', 'tempo_traveller']),
    pickupLocation: z.string().trim().min(2).max(120),
    dropLocation: z.string().trim().min(2).max(120),
    availableDates: z.array(z.string().or(z.date())).optional().default([]),
    passengerCapacity: z.number().int().min(1),
    pricingType: z.enum(['per_vehicle', 'per_seat']).optional().default('per_vehicle'),
    price: z.number().min(0),
    journeyDurationHours: z.number().min(0.5),
    totalUnits: z.number().int().min(0),
    availableUnits: z.number().int().min(0),
    amenities: z.array(z.string().trim()).optional().default([]),
    description: z.string().trim().max(2000).optional().default(''),
    images: z.array(z.string().trim().url()).optional().default([]),
    isActive: z.boolean().optional(),
    isSample: z.boolean().optional(),
  }),
});

export const updateTransportSchema = z.object({
  params: z.object({ id: objectId }),
  body: createTransportSchema.shape.body.partial(),
});

export const availabilityQuerySchema = z.object({
  query: z.object({
    checkIn: z.string().min(4),
    checkOut: z.string().min(4),
    guests: z.string().optional(),
    rooms: z.string().optional(),
  }),
});
