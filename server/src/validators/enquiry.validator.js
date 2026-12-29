import { z } from 'zod';

export const createEnquirySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().email('Enter a valid email address').transform((v) => v.toLowerCase()),
    phone: z
      .string()
      .trim()
      .max(20)
      .refine((v) => v === '' || /^[0-9+\-()\s]{8,20}$/.test(v), 'Enter a valid phone number (8–20 digits)')
      .optional()
      .or(z.literal('')),
    subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(120),
    message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000, 'Message cannot exceed 2000 characters'),
    packageId: z
      .string()
      .trim()
      .refine((v) => v === '' || /^[a-fA-F0-9]{24}$/.test(v), 'Invalid package ID')
      .optional()
      .or(z.literal('')),
  }),
});

export const trackEnquirySchema = z.object({
  query: z.object({
    referenceId: z.string().trim().min(8).max(32),
    email: z.string().trim().email().transform((v) => v.toLowerCase()),
  }),
});

export const adminUpdateEnquirySchema = z.object({
  params: z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) }),
  body: z
    .object({
      status: z.enum(['new', 'in_progress', 'resolved', 'closed']).optional(),
      customerReply: z.string().trim().max(3000).optional(),
      internalNote: z.string().trim().min(2).max(1000).optional(),
      notifyCustomer: z.boolean().optional(),
    })
    .refine((v) => v.status !== undefined || v.customerReply !== undefined || v.internalNote !== undefined, {
      message: 'Provide a status, customer reply, or internal note',
    }),
});
