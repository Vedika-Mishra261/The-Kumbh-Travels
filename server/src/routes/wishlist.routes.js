import { Router } from 'express';
import * as ctrl from '../controllers/wishlist.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', ctrl.getWishlist);
router.get('/ids', ctrl.getWishlistIds);
router.post('/:packageId', ctrl.addToWishlist);
router.delete('/:packageId', ctrl.removeFromWishlist);

export default router;
