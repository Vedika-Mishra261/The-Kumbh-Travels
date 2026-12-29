import { z } from 'zod';
import { PRICING_MODES, VEHICLE_TYPES } from '../services/fleet.constants.js';
import {
  idParams,
  paginationQuery,
  optionalQueryBool,
  optionalQueryInt,
  hhmm,
  dayString,
  localDateArray,
  bodyNumber,
} from './fleetCommon.js';

const pointSchema = z.object({
  name: z.string().trim().min(2).max(150),
  time: z.string().trim().max(10).optional().default(''),
});

const scheduleShape = {
  route: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid route ID'),
  vehicle: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid vehicle ID'),
  driver: z
    .union([z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid driver ID'), z.null(), z.literal('')])
    .optional()
    .nullable(),
  availableDates: localDateArray(120).refine((arr) => arr.length >= 1, 'Select at least one departure date'),
  departureTime: hhmm,
  arrivalTime: hhmm,
  pricingMode: z.enum(PRICING_MODES).optional(),
  pricePerSeat: bodyNumber(z.coerce.number().int().min(0).max(1000000)).optional(),
  fullVehiclePrice: bodyNumber(z.coerce.number().int().min(0).max(10000000)).optional(),
  boardingPoints: z.array(pointSchema).max(20).optional(),
  dropoffPoints: z.array(pointSchema).max(20).optional(),
  isActive: z.boolean().optional().default(true),
  isSample: z.boolean().optional().default(false),
  notes: z.string().trim().max(1000).optional().default(''),
};

export const createScheduleSchema = z.object({
  body: z.object(scheduleShape),
});

export const updateScheduleSchema = z.object({
  params: idParams,
  body: z.object(scheduleShape).partial(),
});

export const publicScheduleQuerySchema = z.object({
  query: z.object({
    ...paginationQuery,
    route: z.string().regex(/^[a-fA-F0-9]{24}$/).optional().or(z.literal('')).transform((v) => v || undefined),
    origin: z.string().trim().max(120).optional(),
    destination: z.string().trim().max(120).optional(),
    date: dayString.optional().or(z.literal('')).transform((v) => v || undefined),
    serviceType: z.enum(['intercity', 'airport_transfer', 'railway_transfer', 'local_sightseeing']).optional(),
    type: z.enum(VEHICLE_TYPES).optional(),
    minPrice: optionalQueryInt(0, 10000000),
    maxPrice: optionalQueryInt(0, 10000000),
    departureWindow: z.enum(['morning', 'afternoon', 'evening', 'night']).optional(),
    passengers: optionalQueryInt(1, 80),
  }),
});

export const adminScheduleQuerySchema = z.object({
  query: z.object({
    ...paginationQuery,
    route: z.string().regex(/^[a-fA-F0-9]{24}$/).optional().or(z.literal('')).transform((v) => v || undefined),
    vehicle: z.string().regex(/^[a-fA-F0-9]{24}$/).optional().or(z.literal('')).transform((v) => v || undefined),
    driver: z.string().regex(/^[a-fA-F0-9]{24}$/).optional().or(z.literal('')).transform((v) => v || undefined),
    operator: z.string().regex(/^[a-fA-F0-9]{24}$/).optional().or(z.literal('')).transform((v) => v || undefined),
    isActive: optionalQueryBool(),
    date: dayString.optional().or(z.literal('')).transform((v) => v || undefined),
  }),
});

export const scheduleSeatsQuerySchema = z.object({
  params: idParams,
  query: z.object({
    date: dayString,
  }),
});

export const seatInventoryListQuerySchema = z.object({
  query: z.object({
    ...paginationQuery,
    schedule: z.string().regex(/^[a-fA-F0-9]{24}$/).optional().or(z.literal('')).transform((v) => v || undefined),
    vehicle: z.string().regex(/^[a-fA-F0-9]{24}$/).optional().or(z.literal('')).transform((v) => v || undefined),
    date: dayString.optional().or(z.literal('')).transform((v) => v || undefined),
  }),
});

export const seatInventoryActionSchema = z.object({
  params: idParams,
  body: z.object({
    seatNumbers: z.array(z.string().trim().min(1).max(10)).min(1).max(80),
    action: z.enum(['block', 'unblock']),
  }),
});

export const seatInventorySyncSchema = z.object({
  body: z.object({
    scheduleId: z.string().regex(/^[a-fA-F0-9]{24}$/),
  }),
});

export const transportBookingAdminQuerySchema = z.object({
  query: z.object({
    ...paginationQuery,
    status: z
      .enum(['hold', 'payment_pending', 'confirmed', 'cancelled', 'refund_pending', 'refunded'])
      .optional(),
    date: dayString.optional().or(z.literal('')).transform((v) => v || undefined),
  }),
});

export const transportBookingMyQuerySchema = z.object({
  query: z.object({
    page: optionalQueryInt(1, 100000).transform((v) => v ?? 1),
    limit: optionalQueryInt(1, 50).transform((v) => v ?? 10),
  }),
});
