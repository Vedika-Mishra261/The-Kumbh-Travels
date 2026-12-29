import { asyncHandler } from '../utils/asyncHandler.js';
import { isAiEnabled, generateChatReply } from '../services/chat.service.js';

export const getChatStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { aiEnabled: isAiEnabled(), assistantName: 'Kumbh Sahayak' } });
});

export const postChatMessage = asyncHandler(async (req, res) => {
  const { message, history } = req.validated.body;
  const result = await generateChatReply({ message, history });
  res.json({ success: true, data: result });
});
