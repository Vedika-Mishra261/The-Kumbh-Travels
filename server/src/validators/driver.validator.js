import { z } from 'zod';
import { DRIVER_STATUSES } from '../services/fleet.constants.js';
import {
  idParams,
  paginationQuery,
  optionalQueryBool,
  phoneField,
  optionalPhoneField,
  optionalEmailField,
  bodyNumber,
  boundedStringArray,
} from './fleetCommon.js';

const licenseExpiryField = z
  .union([z.string().trim(), z.date(), z.null()])
  .optional()
  .nullable()
  .refine(
    (v) => {
      if (!v) return true;
      const d = new Date(v);
      return !Number.isNaN(d.getTime());
    },
    { message: 'Enter a valid license expiry date' }
  );

const driverShape = {
  fullName: z.string().trim().min(2).max(100),
  phone: phoneField,
  licenseNumber: z.string().trim().min(4).max(30),
  licenseExpiry: licenseExpiryField,
  licenseCategories: boundedStringArray(12, 20).optional().default([]),
  experienceYears: bodyNumber(z.coerce.number().min(0).max(60)).optional().default(0),
  alternatePhone: optionalPhoneField,
  email: optionalEmailField,
  address: z.string().trim().max(300).optional().default(''),
  emergencyContact: optionalPhoneField,
  languages: boundedStringArray(10, 30).optional().default(['Hindi']),
  status: z.enum(DRIVER_STATUSES).optional().default('available'),
  isActive: z.boolean().optional().default(true),
  notes: z.string().trim().max(1000).optional().default(''),
};

export const createDriverSchema = z.object({
  body: z.object(driverShape),
});

export const updateDriverSchema = z.object({
  params: idParams,
  body: z.object(driverShape).partial(),
});

export const driverListQuerySchema = z.object({
  query: z.object({
    ...paginationQuery,
    status: z.enum(DRIVER_STATUSES).optional(),
    isActive: optionalQueryBool(),
  }),
});
