import { Router } from 'express';
import * as ctrl from '../controllers/review.controller.js';
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { reviewLimiter } from '../middleware/rateLimit.js';
import {
  createReviewSchema,
  updateReviewSchema,
  reviewIdParamSchema,
  adminUpdateReviewSchema,
} from '../validators/review.validator.js';

const router = Router();

router.get('/package/:packageId', optionalAuth, ctrl.listPackageReviews);
router.get('/eligibility/:packageId', requireAuth, ctrl.getReviewEligibility);
router.post('/', requireAuth, reviewLimiter, validate(createReviewSchema), ctrl.createReview);
router.patch('/:id', requireAuth, reviewLimiter, validate(updateReviewSchema), ctrl.updateReview);
router.delete('/:id', requireAuth, validate(reviewIdParamSchema), ctrl.deleteReview);
router.post('/:id/helpful', requireAuth, reviewLimiter, validate(reviewIdParamSchema), ctrl.toggleHelpful);

router.get('/admin/all', requireAuth, requireRole('admin'), ctrl.adminListReviews);
router.patch('/admin/:id', requireAuth, requireRole('admin'), validate(adminUpdateReviewSchema), ctrl.adminUpdateReview);

export default router;
