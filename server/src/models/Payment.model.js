import mongoose from 'mongoose';

export const PAYMENT_STATUSES = [
  'created',
  'pending',
  'paid',
  'failed',
  'refund_pending',
  'refunded',
  'cancelled',
];

const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    provider: { type: String, default: 'razorpay' },
    razorpayOrderId: { type: String, index: true, unique: true, sparse: true },
    razorpayPaymentId: { type: String, index: true, sparse: true },
    razorpaySignature: { type: String, default: '' },
    method: { type: String, default: '' },
    status: { type: String, enum: PAYMENT_STATUSES, default: 'created', index: true },
    refundedAmount: { type: Number, default: 0, min: 0 },
    refunds: [
      {
        refundId: String,
        amount: Number,
        status: { type: String, default: 'requested' },
        reason: String,
        createdAt: { type: Date, default: Date.now },
        processedAt: Date,
      },
    ],
    processedWebhookEvents: { type: [String], default: [], select: false },
    failureReason: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Payment', paymentSchema);
