import { z } from 'zod';
import { isLocalUploadUrl } from '../config/uploads.js';
import { parseDayUTC, timeToMinutes } from '../services/fleet.constants.js';

export const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid ID');
export const idParams = z.object({ id: objectId });
export const idParamSchema = z.object({ params: idParams });

export const emptyToUndefined = (v) => (v === '' || v === null || v === undefined ? undefined : v);

export const optionalQueryInt = (min = 1, max = 1000000) =>
  z.preprocess(
    (v) => {
      const val = emptyToUndefined(v);
      return val === undefined ? undefined : Number(val);
    },
    z.number().int().min(min).max(max).optional()
  );

export const optionalQueryBool = () =>
  z.preprocess(
    (v) => {
      const val = emptyToUndefined(v);
      if (val === undefined) return undefined;
      if (val === true || val === 'true') return true;
      if (val === false || val === 'false') return false;
      return val;
    },
    z.boolean().optional()
  );

export const bodyNumber = (schema) =>
  z.preprocess((v) => (v === '' || v === null || v === undefined ? undefined : v), schema);

export const paginationQuery = {
  page: optionalQueryInt(1, 100000).transform((v) => v ?? 1),
  limit: optionalQueryInt(1, 50).transform((v) => v ?? 10),
  search: z.string().trim().max(80).optional(),
};

export const hhmm = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm 24-hour format')
  .refine((v) => !Number.isNaN(timeToMinutes(v)), 'Invalid time');

export const dayString = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .refine((v) => parseDayUTC(v) !== null, 'Invalid calendar date');

export const dayOrIso = z
  .union([dayString, z.string().trim().datetime(), z.date()])
  .refine((v) => parseDayUTC(v) !== null, 'Invalid date value');

export const phoneField = z
  .string()
  .trim()
  .min(8, 'Phone number must be at least 8 digits')
  .max(20)
  .regex(/^[0-9+\-()\s]+$/, 'Enter a valid phone number');

export const optionalPhoneField = z
  .string()
  .trim()
  .max(20)
  .refine((v) => v === '' || /^[0-9+\-()\s]{8,20}$/.test(v), 'Enter a valid phone number')
  .optional()
  .default('');

export const optionalEmailField = z
  .string()
  .trim()
  .max(120)
  .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email address')
  .optional()
  .default('');

export const imageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) => /^https?:\/\/\S+$/i.test(v) || isLocalUploadUrl(v),
    'Image must be an http(s) URL or an uploaded image path'
  );

export const boundedStringArray = (maxItems, maxLen = 80) =>
  z
    .array(z.string().trim().min(1).max(maxLen))
    .max(maxItems, `At most ${maxItems} items are allowed`)
    .transform((arr) => [...new Set(arr)]);

export const localDateArray = (maxItems) =>
  z.array(dayOrIso).max(maxItems, `At most ${maxItems} dates are allowed`);

export const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const buildPagination = (query = {}) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
  return { page, limit, skip: (page - 1) * limit };
};

export const paginationMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  pages: Math.max(1, Math.ceil(total / limit)),
});
