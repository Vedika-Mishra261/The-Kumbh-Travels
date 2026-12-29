import { Router } from 'express';
import {
  listDrivers,
  getDriver,
  createDriverHandler,
  updateDriverHandler,
  deleteDriverHandler,
} from '../controllers/driver.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminWriteLimiter } from '../middleware/rateLimit.js';
import {
  createDriverSchema,
  updateDriverSchema,
  driverListQuerySchema,
} from '../validators/driver.validator.js';
import { idParamSchema } from '../validators/fleetCommon.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/', validate(driverListQuerySchema), listDrivers);
router.get('/:id', validate(idParamSchema), getDriver);
router.post('/', adminWriteLimiter, validate(createDriverSchema), createDriverHandler);
router.patch('/:id', adminWriteLimiter, validate(updateDriverSchema), updateDriverHandler);
router.delete('/:id', adminWriteLimiter, validate(idParamSchema), deleteDriverHandler);

export default router;
