import { Router } from 'express';
import {
  getBookingQuote,
  createBookingHandler,
  listMyBookings,
  getMyBookingStats,
  getBookingById,
  cancelBookingHandler,
  downloadInvoice,
  adminListBookings,
  adminUpdateBookingStatus,
} from '../controllers/booking.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createBookingSchema,
  quoteBookingSchema,
  cancelBookingSchema,
  adminUpdateStatusSchema,
} from '../validators/booking.validator.js';

const router = Router();

router.use(requireAuth);

router.post('/quote', validate(quoteBookingSchema), getBookingQuote);
router.post('/', validate(createBookingSchema), createBookingHandler);
router.get('/my', listMyBookings);
router.get('/my/stats', getMyBookingStats);
router.get('/admin/all', requireRole('admin'), adminListBookings);
router.patch('/admin/:id/status', requireRole('admin'), validate(adminUpdateStatusSchema), adminUpdateBookingStatus);
router.get('/:id', getBookingById);
router.post('/:id/cancel', validate(cancelBookingSchema), cancelBookingHandler);
router.get('/:id/invoice', downloadInvoice);

export default router;
