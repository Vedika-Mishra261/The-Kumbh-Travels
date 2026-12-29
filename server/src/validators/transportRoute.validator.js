import { z } from 'zod';
import { VEHICLE_SERVICE_CATEGORIES, LOCATION_TYPES } from '../services/fleet.constants.js';
import { idParams, paginationQuery, optionalQueryBool, bodyNumber } from './fleetCommon.js';

const stopShape = z
  .object({
    name: z.string().trim().min(2).max(120),
    city: z.string().trim().max(80).optional().default(''),
    arrivalOffsetMinutes: bodyNumber(z.coerce.number().int().min(0).max(10000)).optional().default(0),
    departureOffsetMinutes: bodyNumber(z.coerce.number().int().min(0).max(10000)).optional().default(0),
  })
  .refine((s) => s.departureOffsetMinutes >= s.arrivalOffsetMinutes, {
    message: 'Stop departure offset cannot be earlier than arrival offset',
    path: ['departureOffsetMinutes'],
  });

const checkRouteBody = (data, ctx) => {
  if (data.origin && data.destination && data.serviceType !== 'local_sightseeing') {
    if (data.origin.trim().toLowerCase() === data.destination.trim().toLowerCase()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Origin and destination must be different unless this is a local sightseeing route',
        path: ['destination'],
      });
    }
  }
};

const routeShape = {
  name: z.string().trim().max(180).optional(),
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{2,20}$/, 'Code must be 2–20 letters, digits, or hyphens')
    .optional()
    .or(z.literal('')),
  origin: z.string().trim().min(2).max(120),
  destination: z.string().trim().min(2).max(120),
  originType: z.enum(LOCATION_TYPES).optional().default('city'),
  destinationType: z.enum(LOCATION_TYPES).optional().default('city'),
  serviceType: z.enum(VEHICLE_SERVICE_CATEGORIES).optional().default('intercity'),
  stops: z.array(stopShape).max(30).optional().default([]),
  distanceKm: bodyNumber(z.coerce.number().min(0).max(20000)).optional().default(0),
  estimatedDurationMinutes: bodyNumber(z.coerce.number().int().min(15).max(10000)).optional().default(120),
  basePricePerSeat: bodyNumber(z.coerce.number().min(0).max(1000000)).optional().default(0),
  baseFullVehiclePrice: bodyNumber(z.coerce.number().min(0).max(10000000)).optional().default(0),
  description: z.string().trim().max(1000).optional().default(''),
  isActive: z.boolean().optional().default(true),
  isSample: z.boolean().optional().default(false),
};

export const createRouteSchema = z.object({
  body: z.object(routeShape).superRefine(checkRouteBody),
});

export const updateRouteSchema = z.object({
  params: idParams,
  body: z
    .object(routeShape)
    .partial()
    .refine((b) => Object.keys(b).length > 0, { message: 'Provide at least one field to update' })
    .superRefine(checkRouteBody),
});

export const routeListQuerySchema = z.object({
  query: z.object({
    ...paginationQuery,
    origin: z.string().trim().max(120).optional(),
    destination: z.string().trim().max(120).optional(),
    serviceType: z.enum(VEHICLE_SERVICE_CATEGORIES).optional(),
    isActive: optionalQueryBool(),
  }),
});
