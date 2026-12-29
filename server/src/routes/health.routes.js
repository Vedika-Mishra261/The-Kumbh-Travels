import mongoose from 'mongoose';
import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get(
  '/health',
  asyncHandler(async (req, res) => {
    const dbStateMap = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
    const dbStatus = dbStateMap[mongoose.connection.readyState] || 'unknown';
    res.status(200).json({
      success: true,
      message: 'THE Kumbh Travels API is running',
      data: {
        service: 'api',
        environment: process.env.NODE_ENV || 'development',
        dbStatus,
        timestamp: new Date().toISOString(),
      },
    });
  })
);

export default router;
