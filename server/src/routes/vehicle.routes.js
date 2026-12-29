import { Router } from 'express';
import {
  listVehicles,
  listVehiclesAdminHandler,
  getVehicle,
  createVehicleHandler,
  updateVehicleHandler,
  setVehicleAvailabilityHandler,
  deleteVehicleHandler,
  addVehicleImagesHandler,
  removeVehicleImageHandler,
} from '../controllers/vehicle.controller.js';
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminWriteLimiter, uploadLimiter, transportSearchLimiter } from '../middleware/rateLimit.js';
import { uploadImagesMiddleware } from '../middleware/upload.js';
import {
  createVehicleSchema,
  updateVehicleSchema,
  vehicleListQuerySchema,
  publicVehicleListQuerySchema,
  vehicleAvailabilitySchema,
  vehicleIdParamsSchema,
  vehicleImageUploadBodySchema,
  vehicleImageRemoveSchema,
} from '../validators/vehicle.validator.js';

const router = Router();

router.get('/', optionalAuth, transportSearchLimiter, validate(publicVehicleListQuerySchema), listVehicles);
router.get('/admin/all', requireAuth, requireRole('admin'), validate(vehicleListQuerySchema), listVehiclesAdminHandler);
router.get('/:id', optionalAuth, validate(vehicleIdParamsSchema), getVehicle);

router.post('/', requireAuth, requireRole('admin'), adminWriteLimiter, validate(createVehicleSchema), createVehicleHandler);
router.patch('/:id', requireAuth, requireRole('admin'), adminWriteLimiter, validate(updateVehicleSchema), updateVehicleHandler);
router.patch(
  '/:id/availability',
  requireAuth,
  requireRole('admin'),
  adminWriteLimiter,
  validate(vehicleAvailabilitySchema),
  setVehicleAvailabilityHandler
);
router.delete('/:id', requireAuth, requireRole('admin'), adminWriteLimiter, validate(vehicleIdParamsSchema), deleteVehicleHandler);

router.post(
  '/:id/images',
  requireAuth,
  requireRole('admin'),
  uploadLimiter,
  uploadImagesMiddleware('images', 5),
  validate(vehicleImageUploadBodySchema),
  addVehicleImagesHandler
);
router.delete(
  '/:id/images',
  requireAuth,
  requireRole('admin'),
  adminWriteLimiter,
  validate(vehicleImageRemoveSchema),
  removeVehicleImageHandler
);

export default router;
