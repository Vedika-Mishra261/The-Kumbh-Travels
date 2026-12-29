import { z } from 'zod';

export const chatMessageSchema = z.object({
  body: z.object({
    message: z.string().trim().min(1, 'Message cannot be empty').max(1000, 'Message is too long (max 1000 characters)'),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().trim().min(1).max(1500),
        })
      )
      .max(10)
      .optional()
      .default([]),
  }),
});
