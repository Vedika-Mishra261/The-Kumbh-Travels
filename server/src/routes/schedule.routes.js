import { Router } from 'express';
import {
  listSchedulesPublic,
  listSchedulesAdmin,
  getSchedule,
  getScheduleSeats,
  createScheduleHandler,
  updateScheduleHandler,
  deleteScheduleHandler,
} from '../controllers/schedule.controller.js';
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminWriteLimiter, transportSearchLimiter } from '../middleware/rateLimit.js';
import { idParamSchema } from '../validators/fleetCommon.js';
import {
  createScheduleSchema,
  updateScheduleSchema,
  publicScheduleQuerySchema,
  adminScheduleQuerySchema,
  scheduleSeatsQuerySchema,
} from '../validators/schedule.validator.js';

const router = Router();

router.get('/', optionalAuth, transportSearchLimiter, validate(publicScheduleQuerySchema), listSchedulesPublic);
router.get('/admin/all', requireAuth, requireRole('admin'), validate(adminScheduleQuerySchema), listSchedulesAdmin);
router.get('/:id/seats', optionalAuth, transportSearchLimiter, validate(scheduleSeatsQuerySchema), getScheduleSeats);
router.get('/:id', optionalAuth, validate(idParamSchema), getSchedule);

router.post('/', requireAuth, requireRole('admin'), adminWriteLimiter, validate(createScheduleSchema), createScheduleHandler);
router.patch('/:id', requireAuth, requireRole('admin'), adminWriteLimiter, validate(updateScheduleSchema), updateScheduleHandler);
router.delete('/:id', requireAuth, requireRole('admin'), adminWriteLimiter, validate(idParamSchema), deleteScheduleHandler);

export default router;
