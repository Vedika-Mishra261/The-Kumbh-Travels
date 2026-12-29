import { Router } from 'express';
import * as ctrl from '../controllers/room.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createRoomSchema, updateRoomSchema } from '../validators/inventory.validator.js';

const router = Router();

router.get('/', ctrl.listRooms);
router.post('/', requireAuth, requireRole('admin'), validate(createRoomSchema), ctrl.createRoom);
router.patch('/:id', requireAuth, requireRole('admin'), validate(updateRoomSchema), ctrl.updateRoom);
router.delete('/:id', requireAuth, requireRole('admin'), ctrl.deleteRoom);

export default router;
