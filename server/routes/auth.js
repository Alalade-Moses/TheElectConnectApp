const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { sendVerifyEmail, sendPasswordResetEmail, sendWelcomeEmail } = require('../utils/email');
const { generateAccessToken, generateRefreshToken, getRefreshTokenExpiry } = require('../utils/generateToken');

// ─── Helper: send tokens ────────────────────────────────────────────────────
const sendTokenResponse = async (user, statusCode, res, message = 'Success') => {
  const accessToken = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);

  // Store refresh token in DB
  user.cleanRefreshTokens();
  user.refreshTokens.push({
    token: refreshToken,
    expiresAt: getRefreshTokenExpiry(),
  });
  await user.save({ validateBeforeSave: false });

  // Sanitize user
  const safeUser = {
    id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    avatarColor: user.avatarColor,
    status: user.status,
    online: user.online,
    emailVerified: user.emailVerified,
    role: user.role,
    createdAt: user.createdAt,
  };

  res.status(statusCode).json({
    success: true,
    message,
    accessToken,
    refreshToken,
    user: safeUser,
  });
};

// ─── POST /api/auth/register ────────────────────────────────────────────────
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    if (!name || !email || !password) {
      return res.status(422).json({ success: false, message: 'Name, email, and password are required.' });
    }
    if (password !== confirmPassword) {
      return res.status(422).json({ success: false, message: 'Passwords do not match.' });
    }
    if (password.length < 8) {
      return res.status(422).json({ success: false, message: 'Password must be at least 8 characters.' });
    }
    // Password strength check
    const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    if (!strongPassword.test(password)) {
      return res.status(422).json({
        success: false,
        message: 'Password must contain uppercase, lowercase, and a number.',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    // Generate avatar color from name
    const colors = ['#0096c7','#00b4d8','#48cae4','#0077b6','#023e8a','#7209b7','#e63946','#2dc653'];
    const avatarColor = colors[name.charCodeAt(0) % colors.length];

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      avatarColor,
    });

    // Send verification email
    const token = user.generateEmailVerifyToken();
    await user.save({ validateBeforeSave: false });

    try {
      await sendVerifyEmail(user, token);
    } catch (emailErr) {
      console.error('Email send failed (non-fatal):', emailErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Account created! Please check your email to verify your account.',
      userId: user._id,
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/auth/verify-email/:token ─────────────────────────────────────
router.get('/verify-email/:token', async (req, res, next) => {
  try {
    const hashed = crypto.createHash('sha256').update(req.params.token).digest('hex');
    const user = await User.findOne({
      emailVerifyToken: hashed,
      emailVerifyExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Verification link is invalid or has expired.' });
    }

    user.emailVerified = true;
    user.emailVerifyToken = undefined;
    user.emailVerifyExpires = undefined;
    await user.save({ validateBeforeSave: false });

    try { await sendWelcomeEmail(user); } catch (_) {}

    res.json({ success: true, message: 'Email verified successfully! You can now log in.' });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/auth/login ───────────────────────────────────────────────────
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(422).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Incorrect email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Your account has been deactivated.' });
    }
    if (!user.emailVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email before logging in.',
        code: 'EMAIL_NOT_VERIFIED',
        userId: user._id,
      });
    }

    // Update online status
    user.online = true;
    user.lastSeen = new Date();

    await sendTokenResponse(user, 200, res, 'Logged in successfully.');
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/auth/refresh-token ──────────────────────────────────────────
router.post('/refresh-token', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(401).json({ success: false, message: 'Refresh token required.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token.' });
    }

    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ success: false, message: 'User not found.' });

    const stored = user.refreshTokens.find((rt) => rt.token === refreshToken && rt.expiresAt > new Date());
    if (!stored) {
      return res.status(401).json({ success: false, message: 'Refresh token revoked or expired. Please log in again.' });
    }

    // Rotate refresh token
    user.refreshTokens = user.refreshTokens.filter((rt) => rt.token !== refreshToken);
    await sendTokenResponse(user, 200, res, 'Token refreshed.');
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/auth/forgot-password ────────────────────────────────────────
const forgotPasswordLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 3, // limits to 3 requests per 5 minutes
  message: { success: false, message: 'Too many password reset requests. Please try again in 5 minutes.' },
});

router.post('/forgot-password', forgotPasswordLimiter, async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(422).json({ success: false, message: 'Email is required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    // Always return success to prevent email enumeration
    if (!user) {
      return res.json({ success: true, message: 'If that email exists, a password reset link has been sent.' });
    }

    const token = user.generatePasswordResetToken();
    await user.save({ validateBeforeSave: false });

    try {
      await sendPasswordResetEmail(user, token);
    } catch (err) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save({ validateBeforeSave: false });
      return next(new Error('Failed to send reset email. Try again later.'));
    }

    res.json({ success: true, message: 'Password reset link sent to your email.' });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/auth/reset-password/:token ──────────────────────────────────
router.post('/reset-password/:token', async (req, res, next) => {
  try {
    const { password, confirmPassword } = req.body;

    if (!password || !confirmPassword) {
      return res.status(422).json({ success: false, message: 'Password and confirmation required.' });
    }
    if (password !== confirmPassword) {
      return res.status(422).json({ success: false, message: 'Passwords do not match.' });
    }
    if (password.length < 8) {
      return res.status(422).json({ success: false, message: 'Password must be at least 8 characters.' });
    }
    const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    if (!strongPassword.test(password)) {
      return res.status(422).json({
        success: false,
        message: 'Password must contain uppercase, lowercase, and a number.',
      });
    }

    const hashed = crypto.createHash('sha256').update(req.params.token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashed,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Reset link is invalid or has expired.' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.refreshTokens = []; // Invalidate all sessions
    await user.save();

    res.json({ success: true, message: 'Password reset successful. You can now log in.' });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/auth/resend-verification ────────────────────────────────────
router.post('/resend-verification', async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase().trim() });

    if (!user || user.emailVerified) {
      return res.json({ success: true, message: 'If applicable, a verification email has been sent.' });
    }

    const token = user.generateEmailVerifyToken();
    await user.save({ validateBeforeSave: false });
    try { await sendVerifyEmail(user, token); } catch (_) {}

    res.json({ success: true, message: 'Verification email re-sent. Check your inbox.' });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/auth/logout ──────────────────────────────────────────────────
router.post('/logout', protect, async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    const user = await User.findById(req.user._id);
    if (user) {
      if (refreshToken) {
        user.refreshTokens = user.refreshTokens.filter((rt) => rt.token !== refreshToken);
      }
      user.online = false;
      user.lastSeen = new Date();
      await user.save({ validateBeforeSave: false });
    }
    res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/auth/me ───────────────────────────────────────────────────────
router.get('/me', protect, (req, res) => {
  res.json({ success: true, user: req.user });
});

module.exports = router;
