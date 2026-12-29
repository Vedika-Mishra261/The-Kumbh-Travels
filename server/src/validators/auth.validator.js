import { z } from 'zod';

const password = z.string().min(8, 'Password must be at least 8 characters').max(128);

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().transform((v) => v.toLowerCase()),
    phone: z.string().trim().min(8).max(20).optional().or(z.literal('')),
    password,
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email().transform((v) => v.toLowerCase()),
    password: z.string().min(1),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({ email: z.string().trim().email().transform((v) => v.toLowerCase()) }),
});

export const resetPasswordSchema = z.object({
  body: z.object({ token: z.string().min(10), password }),
});

export const changePasswordSchema = z.object({
  body: z.object({ currentPassword: z.string().min(1), newPassword: password }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().min(8).max(20).optional().or(z.literal('')),
  }),
});
