import { env } from '../config/env.js';

export const notFound = (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
};

export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (!err.statusCode && err.code === 11000) {
    statusCode = 409;
    const keys = Object.keys(err.keyPattern || err.keyValue || {});
    message = keys.length
      ? `A record with this ${keys.join(', ')} already exists`
      : 'A record with these details already exists';
  } else if (!err.statusCode && err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for ${err.path || 'field'}`;
  } else if (!err.statusCode && err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors || {}).map((e) => e.message).join('; ') || 'Validation failed';
  }

  const payload = { success: false, message };
  if (err.details) payload.details = err.details;
  if (env.nodeEnv !== 'production') payload.stack = err.stack;
  res.status(statusCode).json(payload);
};
