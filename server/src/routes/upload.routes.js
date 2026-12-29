import { Router } from 'express';
import { uploadImagesHandler, deleteUploadedImageHandler } from '../controllers/upload.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminWriteLimiter, uploadLimiter } from '../middleware/rateLimit.js';
import { uploadImagesMiddleware } from '../middleware/upload.js';
import { deleteImageSchema } from '../validators/vehicle.validator.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.post('/images', uploadLimiter, uploadImagesMiddleware('images', 5), uploadImagesHandler);
router.delete('/images', adminWriteLimiter, validate(deleteImageSchema), deleteUploadedImageHandler);

export default router;
