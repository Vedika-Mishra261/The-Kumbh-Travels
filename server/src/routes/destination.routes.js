import { Router } from 'express';
import * as ctrl from '../controllers/destination.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createDestinationSchema, updateDestinationSchema } from '../validators/catalog.validator.js';

const router = Router();
router.get('/', ctrl.listDestinations);
router.post('/', requireAuth, requireRole('admin'), validate(createDestinationSchema), ctrl.createDestination);
router.patch('/:id', requireAuth, requireRole('admin'), validate(updateDestinationSchema), ctrl.updateDestination);
router.delete('/:id', requireAuth, requireRole('admin'), ctrl.deleteDestination);
export default router;
