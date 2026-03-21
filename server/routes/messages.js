const express = require('express');
const router = express.Router();
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const User = require('../models/User');
const { GoogleGenAI } = require('@google/genai');
const { protect } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../client/uploads/voice');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `voice_${req.user._id}_${Date.now()}.webm`);
  },
});

const uploadVoice = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('audio/') || file.mimetype.startsWith('video/webm')) cb(null, true);
    else cb(new Error('Only audio/webm files allowed.'));
  },
});

// ─── GET /api/messages/:chatId — paginated history ──────────────────────────
router.get('/:chatId', protect, async (req, res, next) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.chatId, participants: req.user._id });
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found.' });

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    const messages = await Message.find({
      chat: req.params.chatId,
      isDeleted: false,
      deletedFor: { $ne: req.user._id },
    })
      .populate('sender', 'id name avatar avatarColor')
      .populate('replyTo', 'id content sender type')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Message.countDocuments({
      chat: req.params.chatId,
      isDeleted: false,
      deletedFor: { $ne: req.user._id },
    });

    res.json({
      success: true,
      messages: messages.reverse(),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/messages/:chatId — send message ──────────────────────────────
router.post('/:chatId', protect, async (req, res, next) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.chatId, participants: req.user._id });
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found.' });

    const { content, type, replyTo } = req.body;
    if (!content || !content.trim()) {
      return res.status(422).json({ success: false, message: 'Message content is required.' });
    }

    const message = await Message.create({
      chat: chat._id,
      sender: req.user._id,
      content: content.trim(),
      type: type || 'text',
      replyTo: replyTo || null,
      deliveredTo: [req.user._id],
    });

    // Update chat last message + activity
    chat.lastMessage = message._id;
    chat.lastActivity = new Date();
    await chat.save();

    const populated = await message.populate('sender', 'id name avatar avatarColor');
    
    // Broadcast instantly to active socket participants
    const io = req.app.get('io');
    if (io) io.to(chat._id.toString()).emit('new_message', { chatId: chat._id.toString(), message: populated });

    res.status(201).json({ success: true, message: populated });

    // AI Bot Integration
    const participantIds = chat.participants.map(String).filter((id) => id !== req.user._id.toString());
    if (
      chat.participants.length === 2 && 
      process.env.GEMINI_API_KEY
    ) {
      const aiBotUser = await User.findOne({ email: 'support@theelect.com' });
      if (aiBotUser && participantIds.includes(String(aiBotUser._id))) {
        setTimeout(async () => {
          try {
            if (io) io.to(chat._id.toString()).emit('user_typing', { chatId: chat._id.toString(), userId: aiBotUser._id.toString(), userName: aiBotUser.name });
            
            const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
            const prompt = `You are TheElect AI, an intelligent, helpful, and highly knowledgeable assistant built into TheElect Connect messaging app. Answer the user's questions on absolutely any topic (science, coding, advice, trivia, etc.) accurately and concisely. Be friendly and conversational. User message: ${content.trim()}`;
            const aiResponse = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
            });
            const aiText = aiResponse.text || "I'm not sure how to respond to that.";

            const aiMessage = await Message.create({
                chat: chat._id,
                sender: aiBotUser._id,
                content: aiText,
                type: 'text',
                deliveredTo: [aiBotUser._id.toString(), req.user._id.toString()]
            });
            
            chat.lastMessage = aiMessage._id;
            chat.lastActivity = new Date();
            await chat.save();
            
            const populatedAiMsg = await aiMessage.populate('sender', 'id name avatar avatarColor');
            
            if (io) {
              io.to(chat._id.toString()).emit('user_stop_typing', { chatId: chat._id.toString(), userId: aiBotUser._id.toString() });
              io.to(chat._id.toString()).emit('new_message', { chatId: chat._id.toString(), message: populatedAiMsg });
            }
          } catch (err) {
            console.error('Gemini API Error:', err.message);
            if (io) io.to(chat._id.toString()).emit('user_stop_typing', { chatId: chat._id.toString(), userId: aiBotUser._id.toString() });
          }
        }, 500);
      }
    }

  } catch (err) {
    next(err);
  }
});

// ─── POST /api/messages/:chatId/voice — send audio message ──────────────────
router.post('/:chatId/voice', protect, uploadVoice.single('audio'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'Audio file required.' });

    const chat = await Chat.findOne({ _id: req.params.chatId, participants: req.user._id });
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found.' });

    const audioUrl = `/uploads/voice/${req.file.filename}`;
    const message = await Message.create({
      chat: chat._id,
      sender: req.user._id,
      content: audioUrl,
      type: 'audio',
      replyTo: req.body.replyTo || null,
      deliveredTo: [req.user._id],
    });

    chat.lastMessage = message._id;
    chat.lastActivity = new Date();
    await chat.save();

    const populated = await message.populate('sender', 'id name avatar avatarColor');
    
    // Auto-broadcast the voice note!
    const io = req.app.get('io');
    if (io) io.to(chat._id.toString()).emit('new_message', { chatId: chat._id.toString(), message: populated });

    res.status(201).json({ success: true, message: populated });
  } catch (err) {
    next(err);
  }
});

const uploadFile = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(__dirname, '../../client/uploads/files');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `file_${req.user._id}_${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    // Only block dangerous executable files
    if (file.mimetype.startsWith('application/x-msdownload') || file.mimetype.includes('javascript') || file.mimetype.includes('exe')) {
      cb(new Error('Executable files are not allowed.'));
    } else {
      cb(null, true);
    }
  },
});

// ─── POST /api/messages/:chatId/file — send file/image ──────────────────────
router.post('/:chatId/file', protect, uploadFile.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'File required.' });

    const chat = await Chat.findOne({ _id: req.params.chatId, participants: req.user._id });
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found.' });

    const fileUrl = `/uploads/files/${req.file.filename}`;
    const isImage = req.file.mimetype.startsWith('image/');
    
    let msgType = isImage ? 'image' : 'file';
    
    const message = await Message.create({
      chat: chat._id,
      sender: req.user._id,
      content: req.body.caption || (isImage ? '📷 Image' : `📎 ${req.file.originalname}`),
      type: msgType,
      fileUrl: fileUrl,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      replyTo: req.body.replyTo || null,
      deliveredTo: [req.user._id],
    });

    chat.lastMessage = message._id;
    chat.lastActivity = new Date();
    await chat.save();

    const populated = await message.populate('sender', 'id name avatar avatarColor');
    
    // Auto-broadcast the file message
    const io = req.app.get('io');
    if (io) io.to(chat._id.toString()).emit('new_message', { chatId: chat._id.toString(), message: populated });

    res.status(201).json({ success: true, message: populated });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/messages/:chatId/read — mark all as read ──────────────────────
router.put('/:chatId/read', protect, async (req, res, next) => {
  try {
    await Message.updateMany(
      {
        chat: req.params.chatId,
        'readBy.user': { $ne: req.user._id },
        sender: { $ne: req.user._id },
        isDeleted: false,
      },
      { $addToSet: { readBy: { user: req.user._id, readAt: new Date() } } }
    );
    res.json({ success: true, message: 'Messages marked as read.' });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /api/messages/:msgId — delete message (soft) ────────────────────
router.delete('/:msgId', protect, async (req, res, next) => {
  try {
    const message = await Message.findById(req.params.msgId);
    if (!message) return res.status(404).json({ success: false, message: 'Message not found.' });

    const isOwner = message.sender.toString() === req.user._id.toString();
    const { deleteFor } = req.body; // 'me' or 'everyone'

    if (deleteFor === 'everyone' && isOwner) {
      message.isDeleted = true;
      message.deletedAt = new Date();
      message.content = 'This message was deleted';
    } else {
      if (!message.deletedFor.includes(req.user._id)) {
        message.deletedFor.push(req.user._id);
      }
    }

    await message.save();
    res.json({ success: true, message: 'Message deleted.' });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/messages/:msgId/edit — edit message ───────────────────────────
router.put('/:msgId/edit', protect, async (req, res, next) => {
  try {
    const { content } = req.body;
    if (!content?.trim()) return res.status(422).json({ success: false, message: 'Content required.' });

    const message = await Message.findOne({
      _id: req.params.msgId,
      sender: req.user._id,
      isDeleted: false,
    });
    if (!message) return res.status(404).json({ success: false, message: 'Message not found.' });

    // Only allow editing within 15 minutes
    const elapsed = Date.now() - message.createdAt.getTime();
    if (elapsed > 15 * 60 * 1000) {
      return res.status(403).json({ success: false, message: 'Cannot edit messages older than 15 minutes.' });
    }

    message.content = content.trim();
    message.isEdited = true;
    message.editedAt = new Date();
    await message.save();

    const populated = await message.populate('sender', 'id name avatar avatarColor');
    res.json({ success: true, message: populated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
