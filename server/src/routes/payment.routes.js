import { Router } from 'express';
import {
  getPaymentConfig,
  createOrderHandler,
  verifyPaymentHandler,
  paymentFailureHandler,
  bookingPaymentsHandler,
  refundHandler,
} from '../controllers/payment.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createOrderSchema,
  verifyPaymentSchema,
  paymentFailureSchema,
  refundSchema,
} from '../validators/payment.validator.js';

const router = Router();

router.get('/config', getPaymentConfig);
router.post('/orders', requireAuth, validate(createOrderSchema), createOrderHandler);
router.post('/verify', requireAuth, validate(verifyPaymentSchema), verifyPaymentHandler);
router.post('/failure', requireAuth, validate(paymentFailureSchema), paymentFailureHandler);
router.get('/booking/:bookingId', requireAuth, bookingPaymentsHandler);
router.post('/admin/refund', requireAuth, requireRole('admin'), validate(refundSchema), refundHandler);

export default router;
