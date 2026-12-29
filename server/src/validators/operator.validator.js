import { z } from 'zod';
import {
  objectId,
  idParams,
  paginationQuery,
  optionalQueryBool,
  phoneField,
  optionalPhoneField,
  optionalEmailField,
  bodyNumber,
} from './fleetCommon.js';

const operatorShape = {
  name: z.string().trim().min(2).max(120),
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{2,20}$/, 'Code must be 2–20 letters, digits, or hyphens')
    .optional()
    .or(z.literal('')),
  contactPerson: z.string().trim().max(100).optional().default(''),
  phone: phoneField,
  email: optionalEmailField,
  gstNumber: z.string().trim().toUpperCase().max(20).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  permitNumber: z.string().trim().toUpperCase().max(60).optional().default(''),
  commissionPercent: bodyNumber(z.coerce.number().min(0).max(50)).optional().default(0),
  isActive: z.boolean().optional().default(true),
  notes: z.string().trim().max(1000).optional().default(''),
};

export const createOperatorSchema = z.object({
  body: z.object(operatorShape),
});

export const updateOperatorSchema = z.object({
  params: idParams,
  body: z.object(operatorShape).partial(),
});

export const operatorListQuerySchema = z.object({
  query: z.object({
    ...paginationQuery,
    isActive: optionalQueryBool(),
    sortBy: z.enum(['name', 'createdAt']).optional().default('name'),
  }),
});

export const operatorIdSchema = z.object({
  params: z.object({ id: objectId }),
});
