import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid ID');
const rating = z.coerce.number().int('Rating must be a whole number').min(1).max(5);
const comment = z.string().trim().min(10, 'Review must be at least 10 characters').max(1500, 'Review cannot exceed 1500 characters');

export const createReviewSchema = z.object({
  body: z.object({
    packageId: objectId,
    rating,
    comment,
  }),
});

export const updateReviewSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      rating: rating.optional(),
      comment: comment.optional(),
    })
    .refine((v) => v.rating !== undefined || v.comment !== undefined, { message: 'Provide rating or comment to update' }),
});

export const reviewIdParamSchema = z.object({
  params: z.object({ id: objectId }),
});

export const adminUpdateReviewSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      status: z.enum(['approved', 'hidden']).optional(),
      adminReply: z.string().trim().max(1500).optional(),
    })
    .refine((v) => v.status !== undefined || v.adminReply !== undefined, { message: 'Provide status or adminReply to update' }),
});
