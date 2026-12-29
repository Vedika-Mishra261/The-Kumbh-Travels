import { Router } from 'express';
import {
  listSeatInventories,
  getSeatInventory,
  syncSeatInventory,
  updateSeatInventorySeats,
} from '../controllers/seatInventory.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminWriteLimiter } from '../middleware/rateLimit.js';
import { idParamSchema } from '../validators/fleetCommon.js';
import {
  seatInventoryListQuerySchema,
  seatInventoryActionSchema,
  seatInventorySyncSchema,
} from '../validators/schedule.validator.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/', validate(seatInventoryListQuerySchema), listSeatInventories);
router.post('/sync', adminWriteLimiter, validate(seatInventorySyncSchema), syncSeatInventory);
router.get('/:id', validate(idParamSchema), getSeatInventory);
router.patch('/:id/seats', adminWriteLimiter, validate(seatInventoryActionSchema), updateSeatInventorySeats);

export default router;
