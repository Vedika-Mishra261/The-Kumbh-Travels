import { Router } from 'express';
import { getChatStatus, postChatMessage } from '../controllers/chat.controller.js';
import { chatLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { chatMessageSchema } from '../validators/chat.validator.js';

const router = Router();

router.get('/status', getChatStatus);
router.post('/message', chatLimiter, validate(chatMessageSchema), postChatMessage);

export default router;
