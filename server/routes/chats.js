const express = require('express');
const router = express.Router();
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// ─── GET /api/chats — list current user's chats ─────────────────────────────
router.get('/', protect, async (req, res, next) => {
  try {
    const chats = await Chat.find({
      participants: req.user._id,
      isActive: true,
    })
      .populate('participants', 'id name avatar avatarColor status online lastSeen')
      .populate({ path: 'lastMessage', populate: { path: 'sender', select: 'name' } })
      .sort({ lastActivity: -1 });

    res.json({ success: true, chats });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/chats — open or create DM ────────────────────────────────────
router.post('/', protect, async (req, res, next) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(422).json({ success: false, message: 'userId is required.' });
    if (userId === req.user._id.toString()) {
      return res.status(422).json({ success: false, message: 'Cannot chat with yourself.' });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) return res.status(404).json({ success: false, message: 'User not found.' });

    // Find existing DM
    let chat = await Chat.findOne({
      isGroup: false,
      participants: { $all: [req.user._id, userId], $size: 2 },
    }).populate('participants', 'id name avatar avatarColor status online lastSeen');

    if (!chat) {
      chat = await Chat.create({
        isGroup: false,
        participants: [req.user._id, userId],
        createdBy: req.user._id,
      });
      chat = await chat.populate('participants', 'id name avatar avatarColor status online lastSeen');
    }

    res.status(201).json({ success: true, chat });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/chats/group — create group chat ──────────────────────────────
router.post('/group', protect, async (req, res, next) => {
  try {
    const { name, participantIds, description } = req.body;
    if (!name) return res.status(422).json({ success: false, message: 'Group name is required.' });
    if (!participantIds || participantIds.length < 1) {
      return res.status(422).json({ success: false, message: 'At least 1 other participant is required.' });
    }

    const allIds = [...new Set([...participantIds, req.user._id.toString()])];
    const colors = ['#0096c7','#00b4d8','#7209b7','#e63946','#2dc653','#f77f00'];
    const avatarColor = colors[name.charCodeAt(0) % colors.length];

    const chat = await Chat.create({
      isGroup: true,
      name: name.trim(),
      description: description?.trim() || '',
      participants: allIds,
      admins: [req.user._id],
      createdBy: req.user._id,
      avatarColor,
    });

    // System message
    await Message.create({
      chat: chat._id,
      sender: req.user._id,
      type: 'system',
      content: `${req.user.name} created "${name}"`,
    });

    const populated = await chat.populate('participants', 'id name avatar avatarColor status online lastSeen');
    res.status(201).json({ success: true, chat: populated });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/chats/:id ──────────────────────────────────────────────────────
router.get('/:id', protect, async (req, res, next) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, participants: req.user._id })
      .populate('participants', 'id name avatar avatarColor status online lastSeen')
      .populate({ path: 'lastMessage', populate: { path: 'sender', select: 'name' } });

    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found.' });
    res.json({ success: true, chat });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/chats/:id — update group name/description/participants ────────
router.put('/:id', protect, async (req, res, next) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, participants: req.user._id });
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found.' });
    if (chat.isGroup && !chat.admins.includes(req.user._id.toString())) {
      return res.status(403).json({ success: false, message: 'Only admins can update the group.' });
    }

    const { name, description, addParticipants, removeParticipants } = req.body;
    if (name) chat.name = name.trim();
    if (description !== undefined) chat.description = description.trim();

    if (addParticipants?.length) {
      addParticipants.forEach((uid) => {
        if (!chat.participants.map(String).includes(uid)) chat.participants.push(uid);
      });
    }
    if (removeParticipants?.length) {
      chat.participants = chat.participants.filter(
        (p) => !removeParticipants.includes(p.toString())
      );
    }

    await chat.save();
    const updated = await chat.populate('participants', 'id name avatar avatarColor status online lastSeen');
    res.json({ success: true, chat: updated });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /api/chats/:id/leave — leave group ──────────────────────────────
router.delete('/:id/leave', protect, async (req, res, next) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, participants: req.user._id, isGroup: true });
    if (!chat) return res.status(404).json({ success: false, message: 'Group chat not found.' });

    chat.participants = chat.participants.filter((p) => p.toString() !== req.user._id.toString());
    chat.admins = chat.admins.filter((a) => a.toString() !== req.user._id.toString());

    // Transfer admin if last admin left
    if (chat.admins.length === 0 && chat.participants.length > 0) {
      chat.admins.push(chat.participants[0]);
    }

    await chat.save();

    await Message.create({
      chat: chat._id,
      sender: req.user._id,
      type: 'system',
      content: `${req.user.name} left the group`,
    });

    res.json({ success: true, message: 'You left the group.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
