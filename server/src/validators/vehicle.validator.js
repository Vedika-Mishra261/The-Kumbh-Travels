import { z } from 'zod';
import {
  VEHICLE_TYPES,
  VEHICLE_SERVICE_CATEGORIES,
  PRICING_MODES,
  VEHICLE_AVAILABILITY_STATUSES,
  parseDayUTC,
  normalizeDayList,
} from '../services/fleet.constants.js';
import {
  idParams,
  paginationQuery,
  optionalQueryBool,
  optionalQueryInt,
  imageUrlSchema,
  bodyNumber,
  localDateArray,
  boundedStringArray,
} from './fleetCommon.js';

const validateDateOverlap = (data, ctx) => {
  const avail = normalizeDayList(data.availableDates || []);
  const blocked = normalizeDayList(data.blockedDates || []);
  if (!avail || !blocked) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid date in availability dates', path: ['availableDates'] });
    return;
  }
  if (avail.length) {
    const blockedSet = new Set(blocked.map((d) => d.getTime()));
    const overlap = avail.find((d) => blockedSet.has(d.getTime()));
    if (overlap) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Date ${overlap.toISOString().slice(0, 10)} cannot be both in availableDates and blockedDates`,
        path: ['blockedDates'],
      });
    }
  }
};

const vehicleShape = {
  name: z.string().trim().min(2).max(120),
  registrationNumber: z
    .string()
    .trim()
    .min(4)
    .max(20)
    .regex(/^[A-Za-z0-9-]+$/, 'Registration number may only contain letters, digits, and hyphens'),
  type: z.enum(VEHICLE_TYPES),
  operator: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid operator ID'),
  defaultDriver: z
    .union([z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid driver ID'), z.null(), z.literal('')])
    .optional()
    .nullable(),
  seatingCapacity: bodyNumber(z.coerce.number().int().min(1).max(80)),
  layout: z
    .object({
      left: bodyNumber(z.coerce.number().int().min(1).max(3)),
      right: bodyNumber(z.coerce.number().int().min(1).max(3)),
    })
    .optional(),
  seatPriceDeltas: z.record(z.string().max(10), z.coerce.number().min(-100000).max(100000)).optional(),
  pricingMode: z.enum(PRICING_MODES).optional(),
  basePricePerSeat: bodyNumber(z.coerce.number().min(0).max(1000000)).optional().default(0),
  fullVehiclePrice: bodyNumber(z.coerce.number().min(0).max(10000000)).optional().default(0),
  serviceCategories: z.array(z.enum(VEHICLE_SERVICE_CATEGORIES)).min(1).max(4).optional(),
  images: z.array(imageUrlSchema).max(8, 'A vehicle can have at most 8 images').optional().default([]),
  amenities: boundedStringArray(25, 60).optional().default([]),
  description: z.string().trim().max(2000).optional().default(''),
  modelYear: bodyNumber(z.coerce.number().int().min(1980).max(2100)).optional().nullable(),
  availableDates: localDateArray(120).optional().default([]),
  blockedDates: localDateArray(120).optional().default([]),
  availabilityStatus: z.enum(VEHICLE_AVAILABILITY_STATUSES).optional().default('available'),
  isActive: z.boolean().optional().default(true),
  isSample: z.boolean().optional().default(false),
};

export const createVehicleSchema = z.object({
  body: z.object(vehicleShape).superRefine(validateDateOverlap),
});

export const updateVehicleSchema = z.object({
  params: idParams,
  body: z.object(vehicleShape).partial().superRefine(validateDateOverlap),
});

export const vehicleListQuerySchema = z.object({
  query: z.object({
    ...paginationQuery,
    type: z.enum(VEHICLE_TYPES).optional(),
    operator: z.string().regex(/^[a-fA-F0-9]{24}$/).optional().or(z.literal('')).transform((v) => v || undefined),
    availabilityStatus: z.enum(VEHICLE_AVAILABILITY_STATUSES).optional(),
    isActive: optionalQueryBool(),
    serviceCategory: z.enum(VEHICLE_SERVICE_CATEGORIES).optional(),
  }),
});

export const vehicleAvailabilitySchema = z.object({
  params: idParams,
  body: z.object({
    availabilityStatus: z.enum(VEHICLE_AVAILABILITY_STATUSES),
    note: z.string().trim().max(300).optional(),
  }),
});

export const vehicleIdParamsSchema = z.object({
  params: idParams,
});

export const vehicleImageUploadBodySchema = z.object({
  params: idParams,
});

export const vehicleImageRemoveSchema = z.object({
  params: idParams,
  body: z.object({ url: z.string().trim().min(1).max(500) }),
});

export const deleteImageSchema = z.object({
  body: z.object({ url: z.string().trim().min(1).max(500) }),
});

export const publicVehicleListQuerySchema = z.object({
  query: z.object({
    ...paginationQuery,
    type: z.enum(VEHICLE_TYPES).optional(),
    serviceCategory: z.enum(VEHICLE_SERVICE_CATEGORIES).optional(),
    minCapacity: optionalQueryInt(1, 80),
    date: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || parseDayUTC(v) !== null, 'Invalid date'),
  }),
});
