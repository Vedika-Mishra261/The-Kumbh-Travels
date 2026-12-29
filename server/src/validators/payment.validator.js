import { z } from 'zod';

export const createOrderSchema = z.object({
  body: z.object({ bookingId: z.string().trim().min(5).max(40) }),
});

export const verifyPaymentSchema = z.object({
  body: z.object({
    bookingId: z.string().trim().min(5).max(40),
    razorpay_order_id: z.string().trim().min(5).max(80),
    razorpay_payment_id: z.string().trim().min(5).max(80),
    razorpay_signature: z.string().trim().min(20).max(200),
  }),
});

export const paymentFailureSchema = z.object({
  body: z.object({
    bookingId: z.string().trim().min(5).max(40),
    razorpayOrderId: z.string().trim().max(80).optional(),
    reason: z.string().trim().max(300).optional(),
  }),
});

export const refundSchema = z.object({
  body: z.object({
    bookingId: z.string().trim().min(5).max(40),
    amount: z.number().positive().optional(),
    reason: z.string().trim().max(200).optional(),
  }),
});
