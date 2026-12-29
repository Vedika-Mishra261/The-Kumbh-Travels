import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');

export const createDestinationSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    slug: z.string().trim().min(2).max(120).toLowerCase(),
    state: z.string().trim().optional().default(''),
    country: z.string().trim().optional().default('India'),
    description: z.string().trim().optional().default(''),
    image: z.string().trim().url().optional().or(z.literal('')),
    isActive: z.boolean().optional(),
  }),
});

export const updateDestinationSchema = z.object({
  params: z.object({ id: objectId }),
  body: createDestinationSchema.shape.body.partial(),
});

export const createPackageSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(150),
    slug: z.string().trim().min(3).max(160).toLowerCase(),
    description: z.string().trim().min(10),
    destination: objectId,
    images: z.array(z.string().trim().url()).optional().default([]),
    coverImage: z.string().trim().url().optional().or(z.literal('')),
    pricePerPerson: z.number().min(0),
    currency: z.string().trim().optional().default('INR'),
    durationDays: z.number().int().min(1),
    durationNights: z.number().int().min(0),
    availableDates: z.array(z.string().or(z.date())).optional().default([]),
    totalSeats: z.number().int().min(0),
    availableSeats: z.number().int().min(0),
    inclusions: z.array(z.string().trim()).optional().default([]),
    exclusions: z.array(z.string().trim()).optional().default([]),
    itinerary: z.array(z.object({ day: z.number().int().min(1), title: z.string().trim(), description: z.string().trim().optional().default('') })).optional().default([]),
    accommodationDetails: z.string().trim().optional().default(''),
    transportationDetails: z.string().trim().optional().default(''),
    cancellationPolicy: z.string().trim().optional().default(''),
    category: z.enum(['budget','premium','family','group','vip','spiritual','custom']).optional().default('spiritual'),
    isActive: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
  }),
});

export const updatePackageSchema = z.object({
  params: z.object({ id: objectId }),
  body: createPackageSchema.shape.body.partial(),
});
