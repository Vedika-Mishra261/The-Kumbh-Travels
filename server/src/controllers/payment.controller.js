import Booking from '../models/Booking.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getPaymentsPublicConfig,
  createPaymentOrder,
  finalizeVerifiedPayment,
  recordPaymentFailure,
  getBookingPayments,
  refundBookingPayment,
  processRazorpayWebhook,
} from '../services/payment.service.js';

export const getPaymentConfig = asyncHandler(async (req, res) => {
  res.json({ success: true, data: getPaymentsPublicConfig() });
});

export const createOrderHandler = asyncHandler(async (req, res) => {
  const result = await createPaymentOrder(req.user, req.validated.body.bookingId);
  res.status(201).json({ success: true, data: result });
});

export const verifyPaymentHandler = asyncHandler(async (req, res) => {
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.validated.body;
  const query = /^[a-fA-F0-9]{24}$/.test(bookingId) ? { _id: bookingId } : { bookingId };
  const booking = await Booking.findOne(query);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (req.user.role !== 'admin' && String(booking.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You do not have access to this booking');
  }

  const result = await finalizeVerifiedPayment({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
    source: 'checkout',
  });

  res.json({
    success: true,
    message: result.booking.status === 'confirmed' ? 'Payment verified and booking confirmed.' : 'Payment verified; refund review required for this booking.',
    data: { booking: result.booking, paymentStatus: result.payment.status },
  });
});

export const paymentFailureHandler = asyncHandler(async (req, res) => {
  const payment = await recordPaymentFailure(req.user, req.validated.body);
  res.json({ success: true, message: 'Payment failure recorded. You can retry payment anytime.', data: { status: payment?.status || 'failed' } });
});

export const bookingPaymentsHandler = asyncHandler(async (req, res) => {
  const data = await getBookingPayments(req.user, req.params.bookingId);
  res.json({ success: true, data });
});

export const refundHandler = asyncHandler(async (req, res) => {
  const { bookingId, amount, reason } = req.validated.body;
  const { booking, payment } = await refundBookingPayment(bookingId, { amount, reason });
  res.json({
    success: true,
    message: booking.status === 'refunded' ? 'Refund completed via Razorpay and booking marked Refunded.' : 'Refund initiated and awaiting processing.',
    data: { bookingStatus: booking.status, paymentStatus: payment.status, refundedAmount: payment.refundedAmount },
  });
});

export const webhookHandler = asyncHandler(async (req, res) => {
  if (!Buffer.isBuffer(req.body)) throw new ApiError(400, 'Webhook requires raw JSON body');
  const signature = req.headers['x-razorpay-signature'];
  const eventId = req.headers['x-razorpay-event-id'];
  const result = await processRazorpayWebhook(req.body, signature, eventId);
  res.status(200).json({ success: true, ...result });
});
