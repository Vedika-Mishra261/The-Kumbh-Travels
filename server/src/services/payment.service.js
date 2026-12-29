import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import Booking from '../models/Booking.model.js';
import Payment from '../models/Payment.model.js';
import { trackEmailTask, sendPaymentConfirmedEmail } from './email.service.js';

let clientCache = null;

export const isPaymentsEnabled = () =>
  Boolean(env.razorpayKeyId && env.razorpayKeySecret && !env.razorpayKeyId.startsWith('replace_'));

export const getPaymentsPublicConfig = () => ({
  enabled: isPaymentsEnabled(),
  provider: 'razorpay',
  mode: env.razorpayKeyId?.startsWith('rzp_live_') ? 'live' : 'test',
  keyId: isPaymentsEnabled() ? env.razorpayKeyId : null,
});

const getClient = () => {
  if (!isPaymentsEnabled()) {
    throw new ApiError(503, 'Online payments are not configured yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env.');
  }
  if (!clientCache) {
    clientCache = new Razorpay({ key_id: env.razorpayKeyId, key_secret: env.razorpayKeySecret });
  }
  return clientCache;
};

const safeCompareHex = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
};

export const verifyCheckoutSignature = (orderId, paymentId, signature) => {
  if (!env.razorpayKeySecret || !orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', env.razorpayKeySecret).update(`${orderId}|${paymentId}`).digest('hex');
  return safeCompareHex(expected, signature);
};

export const verifyWebhookSignature = (rawBody, signature) => {
  if (!env.razorpayWebhookSecret || !Buffer.isBuffer(rawBody) || !signature) return false;
  const expected = crypto.createHmac('sha256', env.razorpayWebhookSecret).update(rawBody).digest('hex');
  return safeCompareHex(expected, signature);
};

export const createPaymentOrder = async (requester, bookingRef) => {
  const query = /^[a-fA-F0-9]{24}$/.test(bookingRef) ? { _id: bookingRef } : { bookingId: bookingRef };
  const booking = await Booking.findOne(query);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (requester.role !== 'admin' && String(booking.user) !== String(requester._id)) {
    throw new ApiError(403, 'You do not have access to this booking');
  }
  if (booking.status === 'confirmed') throw new ApiError(409, 'This booking is already confirmed');
  if (!['payment_pending', 'pending'].includes(booking.status)) {
    throw new ApiError(409, `Cannot pay for a ${booking.status.replace('_', ' ')} booking`);
  }
  if (booking.pricing.totalAmount <= 0) throw new ApiError(400, 'Invalid booking amount');

  const existingPaid = await Payment.findOne({ booking: booking._id, status: { $in: ['paid', 'refund_pending', 'refunded'] } });
  if (existingPaid) throw new ApiError(409, 'This booking already has a completed payment');

  const client = getClient();
  const amountInPaise = Math.round(booking.pricing.totalAmount * 100);
  let order;
  try {
    order = await client.orders.create({
      amount: amountInPaise,
      currency: booking.pricing.currency || 'INR',
      receipt: booking.bookingId.slice(0, 40),
      notes: { bookingId: booking.bookingId, bookingDbId: String(booking._id) },
    });
  } catch (err) {
    const msg = err?.error?.description || err?.message || 'Razorpay order creation failed';
    throw new ApiError(502, `Razorpay order creation failed: ${msg}`);
  }

  await Payment.updateMany(
    { booking: booking._id, status: { $in: ['created', 'pending'] } },
    { $set: { status: 'cancelled' } }
  );

  const payment = await Payment.create({
    booking: booking._id,
    user: booking.user,
    amount: booking.pricing.totalAmount,
    currency: booking.pricing.currency || 'INR',
    provider: 'razorpay',
    razorpayOrderId: order.id,
    status: 'created',
  });

  return {
    keyId: env.razorpayKeyId,
    mode: getPaymentsPublicConfig().mode,
    payment: {
      id: payment._id,
      razorpayOrderId: order.id,
      amount: payment.amount,
      amountInPaise,
      currency: payment.currency,
      status: payment.status,
    },
    booking: { id: booking._id, bookingId: booking.bookingId, status: booking.status },
  };
};

const fetchRazorpayPayment = async (razorpayPaymentId) => {
  try {
    return await getClient().payments.fetch(razorpayPaymentId);
  } catch (err) {
    throw new ApiError(502, 'Could not verify payment status with Razorpay. Please contact support before retrying.');
  }
};

export const finalizeVerifiedPayment = async (
  { razorpayOrderId, razorpayPaymentId, razorpaySignature = '', source = 'checkout', webhookEventId = null },
  { fetchPaymentFn = null } = {}
) => {
  if (source === 'checkout') {
    if (!verifyCheckoutSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature)) {
      throw new ApiError(400, 'Invalid payment signature. Payment could not be verified.');
    }
  }

  const payment = await Payment.findOne({ razorpayOrderId });
  if (!payment) throw new ApiError(404, 'Payment order not found');

  if (webhookEventId) {
    const claimed = await Payment.findOneAndUpdate(
      { _id: payment._id, processedWebhookEvents: { $ne: webhookEventId } },
      { $addToSet: { processedWebhookEvents: webhookEventId } }
    );
    if (!claimed) {
      const b = await Booking.findById(payment.booking);
      return { payment: await Payment.findById(payment._id), booking: b, alreadyProcessed: true };
    }
  }

  let booking = await Booking.findById(payment.booking);
  if (!booking) throw new ApiError(404, 'Booking not found for this payment');

  if (payment.status === 'paid') {
    return { payment, booking, alreadyProcessed: true };
  }

  const fetcher = fetchPaymentFn || fetchRazorpayPayment;
  const rp = await fetcher(razorpayPaymentId);

  if (!rp || rp.order_id !== razorpayOrderId) {
    throw new ApiError(400, 'Payment order reference mismatch');
  }
  if (Number(rp.amount) !== Math.round(payment.amount * 100) || (rp.currency || 'INR') !== payment.currency) {
    throw new ApiError(400, 'Payment amount verification failed. Please contact support.');
  }
  if (rp.status !== 'captured') {
    throw new ApiError(409, `Payment is in status "${rp.status}", not captured. Your booking is not confirmed.`);
  }

  const updatedPayment = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $ne: 'paid' } },
    {
      $set: {
        status: 'paid',
        razorpayPaymentId,
        razorpaySignature: razorpaySignature || payment.razorpaySignature,
        method: rp.method || '',
        failureReason: '',
      },
    },
    { new: true }
  );
  const finalPayment = updatedPayment || (await Payment.findById(payment._id));

  let note = source === 'webhook' ? 'Payment captured via Razorpay webhook' : 'Payment verified & captured via Razorpay Checkout';
  let newStatus = 'confirmed';

  if (booking.status === 'cancelled') {
    newStatus = 'refund_pending';
    note = 'Payment captured after booking cancellation — refund review required';
    booking.status = newStatus;
    booking.statusHistory.push({ status: newStatus, note, at: new Date() });
    await booking.save();
  } else if (['pending', 'payment_pending'].includes(booking.status)) {
    const updatedBooking = await Booking.findOneAndUpdate(
      { _id: booking._id, status: { $in: ['pending', 'payment_pending'] } },
      { $set: { status: 'confirmed' }, $push: { statusHistory: { status: 'confirmed', note, at: new Date() } } },
      { new: true }
    );
    booking = updatedBooking || (await Booking.findById(booking._id));
  }

  if (updatedPayment) {
    trackEmailTask(sendPaymentConfirmedEmail(booking, finalPayment));
  }

  return { payment: finalPayment, booking, alreadyProcessed: false };
};

export const recordPaymentFailure = async (requester, { bookingId, razorpayOrderId, reason = 'Payment failed or cancelled by user' }) => {
  const query = /^[a-fA-F0-9]{24}$/.test(bookingId) ? { _id: bookingId } : { bookingId };
  const booking = await Booking.findOne(query);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (requester.role !== 'admin' && String(booking.user) !== String(requester._id)) {
    throw new ApiError(403, 'You do not have access to this booking');
  }
  const filter = { booking: booking._id, status: { $ne: 'paid' } };
  if (razorpayOrderId) filter.razorpayOrderId = razorpayOrderId;
  await Payment.updateMany(filter, { $set: { status: 'failed', failureReason: String(reason).slice(0, 300) } });
  const latest = await Payment.findOne({ booking: booking._id }).sort({ createdAt: -1 });
  return latest;
};

export const getBookingPayments = async (requester, bookingId) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (requester.role !== 'admin' && String(booking.user) !== String(requester._id)) {
    throw new ApiError(403, 'You do not have access to this booking');
  }
  const payments = await Payment.find({ booking: booking._id }).sort({ createdAt: -1 }).limit(10);
  return {
    payments: payments.map((p) => ({
      id: p._id,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      method: p.method,
      razorpayOrderId: p.razorpayOrderId,
      razorpayPaymentId: p.razorpayPaymentId ? `...${p.razorpayPaymentId.slice(-6)}` : undefined,
      refundedAmount: p.refundedAmount,
      refunds: p.refunds || [],
      failureReason: p.failureReason,
      createdAt: p.createdAt,
    })),
  };
};

export const refundBookingPayment = async (bookingRef, { amount, reason = '' }, { refundFn = null } = {}) => {
  const query = /^[a-fA-F0-9]{24}$/.test(bookingRef) ? { _id: bookingRef } : { bookingId: bookingRef };
  const booking = await Booking.findOne(query);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!['confirmed', 'refund_pending'].includes(booking.status)) {
    throw new ApiError(409, `Only confirmed or refund-pending bookings can be refunded (current: ${booking.status})`);
  }

  const payment = await Payment.findOne({ booking: booking._id, status: { $in: ['paid', 'refund_pending'] } }).sort({ createdAt: -1 });
  if (!payment || !payment.razorpayPaymentId) {
    throw new ApiError(409, 'No captured payment found for this booking');
  }

  const remaining = Math.round((payment.amount - (payment.refundedAmount || 0)) * 100) / 100;
  const refundAmount = amount !== undefined && amount !== null ? Math.round(Number(amount) * 100) / 100 : remaining;
  if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > remaining + 1e-9) {
    throw new ApiError(400, `Refund amount must be between ₹0.01 and ₹${remaining}`);
  }

  let rzpRefund;
  if (refundFn) {
    rzpRefund = await refundFn(payment.razorpayPaymentId, Math.round(refundAmount * 100));
  } else {
    const client = getClient();
    try {
      rzpRefund = await client.payments.refund(payment.razorpayPaymentId, {
        amount: Math.round(refundAmount * 100),
        speed: 'normal',
        notes: { bookingId: booking.bookingId, reason: String(reason || '').slice(0, 180) },
      });
    } catch (err) {
      const msg = err?.error?.description || err?.message || 'Razorpay refund failed';
      throw new ApiError(502, `Refund could not be initiated: ${msg}`);
    }
  }

  const status = rzpRefund?.status || 'pending';
  const isProcessed = status === 'processed';

  payment.refunds.push({
    refundId: rzpRefund.id || '',
    amount: refundAmount,
    status,
    reason: reason || '',
    createdAt: new Date(),
    ...(isProcessed ? { processedAt: new Date() } : {}),
  });
  if (isProcessed) {
    payment.refundedAmount = Math.round(((payment.refundedAmount || 0) + refundAmount) * 100) / 100;
  }

  const fullyRefunded = isProcessed && payment.refundedAmount >= payment.amount - 0.01;
  payment.status = fullyRefunded ? 'refunded' : 'refund_pending';
  await payment.save();

  if (booking.status === 'confirmed' || fullyRefunded) {
    const nextBookingStatus = fullyRefunded ? 'refunded' : 'refund_pending';
    booking.status = nextBookingStatus;
    booking.statusHistory.push({
      status: nextBookingStatus,
      note: isProcessed ? `Refund of ₹${refundAmount} processed via Razorpay` : `Refund of ₹${refundAmount} initiated (awaiting settlement)`,
      at: new Date(),
    });
    await booking.save();
  }

  return { booking, payment };
};

export const processRazorpayWebhook = async (rawBody, signature, eventIdHeader, { fetchPaymentFn = null } = {}) => {
  if (!env.razorpayWebhookSecret) {
    throw new ApiError(503, 'Webhook secret is not configured on the server');
  }
  if (!verifyWebhookSignature(rawBody, signature)) {
    throw new ApiError(400, 'Invalid webhook signature');
  }

  const payload = JSON.parse(rawBody.toString('utf8'));
  const event = payload.event;
  const paymentEntity = payload.payload?.payment?.entity;
  const refundEntity = payload.payload?.refund?.entity;

  if (event === 'payment.captured' || event === 'order.paid') {
    const orderId = paymentEntity?.order_id;
    const paymentId = paymentEntity?.id;
    if (!orderId || !paymentId) return { ignored: true };
    const eventKey = eventIdHeader || `${event}:${paymentId}`;
    const existing = await Payment.findOne({ razorpayOrderId: orderId });
    if (!existing) return { ignored: true };
    const result = await finalizeVerifiedPayment(
      { razorpayOrderId: orderId, razorpayPaymentId: paymentId, source: 'webhook', webhookEventId: eventKey },
      { fetchPaymentFn }
    );
    return { processed: true, status: result.booking.status, alreadyProcessed: result.alreadyProcessed };
  }

  if (event === 'payment.failed') {
    if (!paymentEntity?.order_id) return { ignored: true };
    await Payment.updateMany(
      { razorpayOrderId: paymentEntity.order_id, status: { $ne: 'paid' } },
      { $set: { status: 'failed', failureReason: paymentEntity.error_description || 'Payment failed at gateway' } }
    );
    return { processed: true, status: 'failed' };
  }

  if (event === 'refund.processed' && refundEntity) {
    const payment = await Payment.findOne({ razorpayPaymentId: refundEntity.payment_id });
    if (!payment) return { ignored: true };
    const refundAmountRupees = Number(refundEntity.amount || 0) / 100;
    const existingIdx = payment.refunds.findIndex((r) => r.refundId === refundEntity.id);
    let delta = refundAmountRupees;
    if (existingIdx >= 0) {
      if (payment.refunds[existingIdx].status === 'processed') return { ignored: true };
      delta = refundAmountRupees - (payment.refunds[existingIdx].amount || 0);
      payment.refunds[existingIdx].status = 'processed';
      payment.refunds[existingIdx].processedAt = new Date();
    } else {
      payment.refunds.push({ refundId: refundEntity.id, amount: refundAmountRupees, status: 'processed', processedAt: new Date() });
    }
    payment.refundedAmount = Math.round((payment.refundedAmount + delta) * 100) / 100;
    const full = payment.refundedAmount >= payment.amount - 0.01;
    payment.status = full ? 'refunded' : 'refund_pending';
    await payment.save();
    if (full) {
      await Booking.updateOne(
        { _id: payment.booking, status: 'refund_pending' },
        { $set: { status: 'refunded' }, $push: { statusHistory: { status: 'refunded', note: 'Refund confirmed via webhook', at: new Date() } } }
      );
    }
    return { processed: true, status: payment.status };
  }

  return { ignored: true };
};
