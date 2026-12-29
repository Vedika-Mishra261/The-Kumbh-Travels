import { Router } from 'express';
import * as ctrl from '../controllers/hotel.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createHotelSchema, updateHotelSchema } from '../validators/inventory.validator.js';

const router = Router();

router.get('/', ctrl.listHotels);
router.get('/slug/:slug', ctrl.getHotelBySlug);
router.post('/availability', ctrl.checkRoomAvailability);
router.post('/', requireAuth, requireRole('admin'), validate(createHotelSchema), ctrl.createHotel);
router.patch('/:id', requireAuth, requireRole('admin'), validate(updateHotelSchema), ctrl.updateHotel);
router.delete('/:id', requireAuth, requireRole('admin'), ctrl.deleteHotel);

export default router;
