const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Multer for avatar uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../client/uploads/avatars');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `avatar_${req.user._id}_${Date.now()}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed.'));
  },
});

// ─── GET /api/users/me ──────────────────────────────────────────────────────
router.get('/me', protect, (req, res) => {
  res.json({ success: true, user: req.user });
});

// ─── PUT /api/users/me ──────────────────────────────────────────────────────
router.put('/me', protect, async (req, res, next) => {
  try {
    const allowed = ['name', 'status', 'phone', 'avatarColor'];
    const updates = {};
    allowed.forEach((key) => {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password -refreshTokens -resetPasswordToken -emailVerifyToken');

    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/users/me/avatar ──────────────────────────────────────────────
router.post('/me/avatar', protect, upload.single('avatar'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded.' });
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: avatarUrl },
      { new: true }
    ).select('-password -refreshTokens');
    res.json({ success: true, avatar: avatarUrl, user });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/users/me/password ─────────────────────────────────────────────
router.put('/me/password', protect, async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(422).json({ success: false, message: 'All password fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(422).json({ success: false, message: 'New passwords do not match.' });
    }
    if (newPassword.length < 8) {
      return res.status(422).json({ success: false, message: 'New password must be at least 8 characters.' });
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    user.refreshTokens = []; // Logout all other sessions
    await user.save();

    res.json({ success: true, message: 'Password updated. Please log in again.' });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/users/search?q=name ───────────────────────────────────────────
router.get('/search', protect, async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q || q.length < 2) return res.json({ success: true, users: [] });
    
    const users = await User.find({
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ],
      _id: { $ne: req.user._id },
      isActive: true,
      emailVerified: true,
    })
      .select('id name email avatar avatarColor status online lastSeen')
      .sort({ online: -1, name: 1 })
      .limit(50);

    res.json({ success: true, users });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/users/:id ──────────────────────────────────────────────────────
router.get('/:id', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select(
      'id name email avatar avatarColor status online lastSeen createdAt'
    );
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
