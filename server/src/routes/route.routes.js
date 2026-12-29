import { Router } from 'express';
import {
  listRoutesPublic,
  listRoutesAdmin,
  getRoute,
  getLocations,
  createRouteHandler,
  updateRouteHandler,
  deleteRouteHandler,
} from '../controllers/transportRoute.controller.js';
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminWriteLimiter } from '../middleware/rateLimit.js';
import { idParamSchema } from '../validators/fleetCommon.js';
import {
  createRouteSchema,
  updateRouteSchema,
  routeListQuerySchema,
} from '../validators/transportRoute.validator.js';

const router = Router();

router.get('/', optionalAuth, validate(routeListQuerySchema), listRoutesPublic);
router.get('/locations', getLocations);
router.get('/admin/all', requireAuth, requireRole('admin'), validate(routeListQuerySchema), listRoutesAdmin);
router.get('/:id', optionalAuth, validate(idParamSchema), getRoute);

router.post('/', requireAuth, requireRole('admin'), adminWriteLimiter, validate(createRouteSchema), createRouteHandler);
router.patch('/:id', requireAuth, requireRole('admin'), adminWriteLimiter, validate(updateRouteSchema), updateRouteHandler);
router.delete('/:id', requireAuth, requireRole('admin'), adminWriteLimiter, validate(idParamSchema), deleteRouteHandler);

export default router;
