import { Router } from 'express';
import {
  listOperators,
  getOperator,
  createOperatorHandler,
  updateOperatorHandler,
  deleteOperatorHandler,
} from '../controllers/operator.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminWriteLimiter } from '../middleware/rateLimit.js';
import {
  createOperatorSchema,
  updateOperatorSchema,
  operatorListQuerySchema,
  operatorIdSchema,
} from '../validators/operator.validator.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/', validate(operatorListQuerySchema), listOperators);
router.get('/:id', validate(operatorIdSchema), getOperator);
router.post('/', adminWriteLimiter, validate(createOperatorSchema), createOperatorHandler);
router.patch('/:id', adminWriteLimiter, validate(updateOperatorSchema), updateOperatorHandler);
router.delete('/:id', adminWriteLimiter, validate(operatorIdSchema), deleteOperatorHandler);

export default router;
