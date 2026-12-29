import { Router } from 'express';
import * as ctrl from '../controllers/transport.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createTransportSchema, updateTransportSchema } from '../validators/inventory.validator.js';

const router = Router();

router.get('/', ctrl.listTransports);
router.post('/verify', ctrl.verifyTransportSelection);
router.post('/', requireAuth, requireRole('admin'), validate(createTransportSchema), ctrl.createTransport);
router.patch('/:id', requireAuth, requireRole('admin'), validate(updateTransportSchema), ctrl.updateTransport);
router.delete('/:id', requireAuth, requireRole('admin'), ctrl.deleteTransport);

export default router;
