import crypto from 'crypto';
import User from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  setAuthCookies,
  clearAuthCookies,
  createPasswordResetToken,
  hashToken,
} from '../utils/authTokens.js';
import { env } from '../config/env.js';
import { isEmailEnabled, trackEmailTask, sendWelcomeEmail, sendPasswordResetEmail } from '../services/email.service.js';

const issueAuth = (res, user) => {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  setAuthCookies(res, accessToken, refreshToken);
};

export const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.validated.body;
  const exists = await User.findOne({ email });
  if (exists) throw new ApiError(409, 'An account with this email already exists');
  const user = await User.create({ name, email, phone: phone || '', password });
  trackEmailTask(sendWelcomeEmail(user));
  issueAuth(res, user);
  res.status(201).json({ success: true, message: 'Registration successful', data: { user: user.toSafeObject() } });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validated.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'Account is inactive');
  issueAuth(res, user);
  res.json({ success: true, message: 'Login successful', data: { user: user.toSafeObject() } });
});

export const logout = asyncHandler(async (req, res) => {
  clearAuthCookies(res);
  res.json({ success: true, message: 'Logged out successfully' });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) throw new ApiError(401, 'Authentication required');
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw new ApiError(401, 'Authentication required');
  }
  if (payload.tokenType !== 'refresh') throw new ApiError(401, 'Authentication required');
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new ApiError(401, 'Authentication required');
  issueAuth(res, user);
  res.json({ success: true, message: 'Session refreshed', data: { user: user.toSafeObject() } });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user.toSafeObject() } });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.validated.body;
  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  await req.user.save();
  res.json({ success: true, message: 'Profile updated', data: { user: req.user.toSafeObject() } });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.validated.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) throw new ApiError(400, 'Current password is incorrect');
  user.password = newPassword;
  await user.save();
  issueAuth(res, user);
  res.json({ success: true, message: 'Password changed successfully' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.validated.body;
  const user = await User.findOne({ email });
  const generic = { success: true, message: 'If an account exists for this email, a reset link has been generated.' };
  if (!user) return res.json(generic);

  const { raw, hashed, expires } = createPasswordResetToken();
  user.passwordResetToken = hashed;
  user.passwordResetExpires = expires;
  await user.save({ validateBeforeSave: false });

  const resetUrl = `${env.clientUrl.replace(/\/$/, '')}/reset-password?token=${raw}`;
  trackEmailTask(sendPasswordResetEmail(user, resetUrl));

  const data = { emailConfigured: isEmailEnabled() };
  // Only expose raw token locally when email delivery is off so dev flows can still be tested without SMTP.
  if (env.nodeEnv !== 'production' && !isEmailEnabled()) {
    data.resetToken = raw;
    data.expiresAt = expires.toISOString();
  }
  return res.json({ ...generic, data });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.validated.body;
  const hashed = hashToken(token);
  const user = await User.findOne({
    passwordResetToken: hashed,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires');
  if (!user) throw new ApiError(400, 'Reset token is invalid or has expired');
  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  clearAuthCookies(res);
  res.json({ success: true, message: 'Password reset successful. Please log in.' });
});
