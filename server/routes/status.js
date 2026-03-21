const express = require('express');
const router = express.Router();
const Status = require('../models/Status');
const Chat = require('../models/Chat');
const { protect } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Multer config for status uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../client/uploads/status');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `status_${req.user._id}_${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Only images and videos are allowed for status.'));
    }
  },
});

// POST /api/status
// Upload a new status (image or video)
router.post('/', protect, upload.single('media'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload an image or video.' });
    }

    const mediaType = req.file.mimetype.startsWith('video/') ? 'video' : 'image';
    const mediaUrl = `/uploads/status/${req.file.filename}`;

    const newStatus = await Status.create({
      user: req.user._id,
      mediaUrl,
      mediaType,
      caption: req.body.caption || '',
      viewers: [],
    });

    res.status(201).json({ success: true, status: newStatus });
  } catch (err) {
    next(err);
  }
});

// GET /api/status
// Get statuses ONLY from users that have a conversation with the current user, or the user's own status
router.get('/', protect, async (req, res, next) => {
  try {
    // Find all chats the user is in
    const chats = await Chat.find({ participants: req.user._id, isActive: true });
    
    // Extract unique participants
    const sharedContactIds = new Set();
    chats.forEach(chat => {
      chat.participants.forEach(p => sharedContactIds.add(p.toString()));
    });
    sharedContactIds.add(req.user._id.toString()); // Always include own statuses

    const statuses = await Status.find({ user: { $in: Array.from(sharedContactIds) } })
      .populate('user', 'name avatar avatarColor')
      .sort({ createdAt: 1 }); // Oldest first inside the group

    // Group by user
    const grouped = {};
    statuses.forEach(st => {
      const uId = String(st.user._id);
      if (!grouped[uId]) {
        grouped[uId] = {
          user: st.user,
          statuses: []
        };
      }
      grouped[uId].statuses.push(st);
    });

    res.json({ success: true, groups: Object.values(grouped) });
  } catch (err) {
    next(err);
  }
});

// POST /api/status/:id/view
// Mark a status as viewed
router.post('/:id/view', protect, async (req, res, next) => {
  try {
    const status = await Status.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { viewers: req.user._id } }, // $addToSet prevents duplicates
      { new: true }
    );
    if (!status) return res.status(404).json({ success: false, message: 'Status not found' });
    
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
