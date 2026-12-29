import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');

const roomSelectionSchema = z.object({
  roomId: objectId,
  roomsRequested: z.number().int().min(1).max(50).default(1),
  checkIn: z.string().optional(),
  checkOut: z.string().optional(),
  guests: z.number().int().min(1).max(500).optional(),
});

const transportSelectionSchema = z.object({
  transportId: objectId,
  quantity: z.number().int().min(1).max(100).default(1),
  passengers: z.number().int().min(1).max(500).optional(),
  date: z.string().optional(),
});

export const quoteOrBookingBodySchema = z.object({
  packageId: objectId.optional().nullable(),
  travelDate: z.string().min(4, 'Travel date is required'),
  passengers: z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email().transform((v) => v.toLowerCase()),
    mobile: z.string().trim().regex(/^[+]?[\d\s-]{8,20}$/, 'Enter a valid mobile number'),
    adults: z.number().int().min(1).max(100).default(1),
    children: z.number().int().min(0).max(100).default(0),
    specialRequirements: z.string().trim().max(1000).optional().default(''),
  }),
  rooms: z.array(roomSelectionSchema).max(5).optional().default([]),
  transports: z.array(transportSelectionSchema).max(5).optional().default([]),
}).refine(
  (d) => d.packageId || d.rooms.length > 0 || d.transports.length > 0,
  { message: 'Select a package, room, or transport service to book' }
);

export const createBookingSchema = z.object({ body: quoteOrBookingBodySchema });
export const quoteBookingSchema = z.object({ body: quoteOrBookingBodySchema });

export const cancelBookingSchema = z.object({
  body: z.object({ reason: z.string().trim().min(3).max(500).default('Customer requested cancellation') }),
});

export const adminUpdateStatusSchema = z.object({
  body: z.object({
    status: z.enum(['pending', 'payment_pending', 'confirmed', 'cancelled', 'refund_pending', 'refunded']),
    note: z.string().trim().max(500).optional().default(''),
  }),
});
