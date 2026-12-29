import { Router } from 'express';
import * as ctrl from '../controllers/enquiry.controller.js';
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { enquiryLimiter, enquiryTrackLimiter } from '../middleware/rateLimit.js';
import {
  createEnquirySchema,
  trackEnquirySchema,
  adminUpdateEnquirySchema,
} from '../validators/enquiry.validator.js';

const router = Router();

router.post('/', optionalAuth, enquiryLimiter, validate(createEnquirySchema), ctrl.createEnquiry);
router.get('/track', enquiryTrackLimiter, validate(trackEnquirySchema), ctrl.trackEnquiry);
router.get('/my', requireAuth, ctrl.listMyEnquiries);

router.get('/admin/all', requireAuth, requireRole('admin'), ctrl.adminListEnquiries);
router.patch('/admin/:id', requireAuth, requireRole('admin'), validate(adminUpdateEnquirySchema), ctrl.adminUpdateEnquiry);

export default router;
