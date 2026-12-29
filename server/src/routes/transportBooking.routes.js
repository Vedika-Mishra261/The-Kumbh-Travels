import { Router } from 'express';
import {
  adminListTransportBookings,
  myTransportBookings,
} from '../controllers/transportBooking.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  transportBookingAdminQuerySchema,
  transportBookingMyQuerySchema,
} from '../validators/schedule.validator.js';

const router = Router();

router.get('/admin/all', requireAuth, requireRole('admin'), validate(transportBookingAdminQuerySchema), adminListTransportBookings);
router.get('/my', requireAuth, validate(transportBookingMyQuerySchema), myTransportBookings);

export default router;
