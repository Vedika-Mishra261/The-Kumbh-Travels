import { Router } from 'express';
import * as ctrl from '../controllers/package.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createPackageSchema, updatePackageSchema } from '../validators/catalog.validator.js';

const router = Router();
router.get('/', ctrl.listPackages);
router.get('/slug/:slug', ctrl.getPackageBySlug);
router.get('/:id', ctrl.getPackageById);
router.post('/', requireAuth, requireRole('admin'), validate(createPackageSchema), ctrl.createPackage);
router.patch('/:id', requireAuth, requireRole('admin'), validate(updatePackageSchema), ctrl.updatePackage);
router.delete('/:id', requireAuth, requireRole('admin'), ctrl.deletePackage);
export default router;
