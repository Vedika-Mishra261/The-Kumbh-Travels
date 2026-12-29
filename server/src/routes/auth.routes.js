import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updateProfileSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), auth.register);
router.post('/login', authLimiter, validate(loginSchema), auth.login);
router.post('/logout', auth.logout);
router.post('/refresh', auth.refresh);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), auth.forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), auth.resetPassword);

router.get('/me', requireAuth, auth.me);
router.patch('/profile', requireAuth, validate(updateProfileSchema), auth.updateProfile);
router.post('/change-password', requireAuth, validate(changePasswordSchema), auth.changePassword);

router.get('/admin/check', requireAuth, requireRole('admin'), (req, res) => {
  res.json({ success: true, message: 'Admin access confirmed' });
});

export default router;
