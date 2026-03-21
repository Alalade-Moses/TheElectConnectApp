require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const jwt = require('jsonwebtoken');

const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const User = require('./models/User');
const Message = require('./models/Message');
const Chat = require('./models/Chat');

// ─── Connect Database ────────────────────────────────────────────────────────
let aiBotUser = null;
connectDB().then(async () => {
  try {
    const botAvatar = 'data:image/svg+xml;utf8,<svg viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg"><path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73A2 2 0 1 1 12 2zm3 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>';
    const botData = {
      name: 'TheElect AI',
      status: 'Ask me absolutely any questions!',
      avatarColor: '#7209b7',
      avatar: botAvatar,
      isActive: true,
      emailVerified: true
    };

    aiBotUser = await User.findOne({ email: 'support@theelect.com' });
    if (!aiBotUser) {
      aiBotUser = await User.create({
        ...botData,
        email: 'support@theelect.com',
        password: require('crypto').randomBytes(20).toString('hex')
      });
      console.log('Created TheElect AI user.');
    } else {
      // Force update existing bot
      Object.assign(aiBotUser, botData);
      await aiBotUser.save();
    }
  } catch (err) {
    console.error('Failed to init AI bot:', err.message);
  }
});

const { GoogleGenAI } = require('@google/genai');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || '*',
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 60000,
});
app.set('io', io);

// ─── Redis Adapter for horizontal scalability ────────────────────────────────
if (process.env.REDIS_URL) {
  const { createClient } = require('redis');
  const { createAdapter } = require('@socket.io/redis-adapter');
  const pubClient = createClient({ url: process.env.REDIS_URL });
  const subClient = pubClient.duplicate();

  Promise.all([pubClient.connect(), subClient.connect()]).then(() => {
    io.adapter(createAdapter(pubClient, subClient));
    console.log('🚀 Redis Adapter connected for scalable Socket.IO cluster');
  }).catch(err => console.error('❌ Redis Adapter connection failed:', err.message));
}

// ─── Security & Middleware ───────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", "wss:", "ws:", "https://fonts.googleapis.com", "https://fonts.gstatic.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      styleSrc: ["'self'", "https://fonts.googleapis.com", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      scriptSrcAttr: ["'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:", "https://*"],
      mediaSrc: ["'self'", "blob:", "https://*"]
    }
  }
}));
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(compression());
app.use(express.json({ limit: '2mb' })); 
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(mongoSanitize());
app.use(xss());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Try again in 15 minutes.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100, // Increased to 100 to allow extensive testing and multiple users
  message: { success: false, message: 'Too many auth attempts. Try again later.' },
});

app.use('/api/', apiLimiter);

// ─── API Routes ──────────────────────────────────────────────────────────────
app.use('/api/auth', authLimiter, require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/chats', require('./routes/chats'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/status', require('./routes/status'));

// ─── Static file serving ─────────────────────────────────────────────────────
const clientDir = path.join(__dirname, '..', 'client');
// Performance: Cache static assets aggressively in browser
app.use(express.static(clientDir, { maxAge: '1d' }));
app.use('/uploads', express.static(path.join(clientDir, 'uploads'), { maxAge: '7d' }));

// SPA fallback – auth.html for auth routes, index.html for app
app.get('/auth*', (req, res) => res.sendFile(path.join(clientDir, 'auth.html')));
app.get('*', (req, res) => res.sendFile(path.join(clientDir, 'index.html')));

// ─── Error Handler ───────────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Socket.io: Online user tracking ─────────────────────────────────────────
const onlineUsers = new Map(); // userId -> Set of socketIds

// Socket.io JWT Auth Middleware
io.use(async (socket, next) => {
  const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
  if (!token) return next(new Error('Authentication required.'));
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('id name avatar avatarColor online');
    if (!user) return next(new Error('User not found.'));
    socket.user = user;
    next();
  } catch (err) {
    next(new Error('Invalid or expired token.'));
  }
});

io.on('connection', async (socket) => {
  const userId = socket.user._id.toString();
  console.log(`🟢 [Socket] Connected: ${socket.user.name} (${socket.id})`);

  // Track online
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId).add(socket.id);

  // Update DB
  await User.findByIdAndUpdate(userId, { online: true, lastSeen: new Date() });

  // Join all the user's chat rooms
  const chats = await Chat.find({ participants: userId, isActive: true }).select('_id');
  chats.forEach((c) => socket.join(c._id.toString()));

  // Broadcast online status to all rooms
  socket.broadcast.emit('user_online', { userId, online: true });

  // ── Emit join event ──────────────────────────────────────────────────────
  socket.emit('connected', { userId, message: 'Connected to TheElect Connect' });

  // ── send_message ─────────────────────────────────────────────────────────
  socket.on('send_message', async (data) => {
    try {
      const { chatId, content, type = 'text', replyTo } = data;
      if (!chatId || !content?.trim()) return;

      const chat = await Chat.findOne({ _id: chatId, participants: userId });
      if (!chat) return;

      const message = await Message.create({
        chat: chatId,
        sender: userId,
        content: content.trim(),
        type,
        replyTo: replyTo || null,
        deliveredTo: [userId],
      });

      chat.lastMessage = message._id;
      chat.lastActivity = new Date();
      await chat.save();

      const populated = await message.populate('sender', 'id name avatar avatarColor');

      // Broadcast to chat room
      io.to(chatId).emit('new_message', { chatId, message: populated });

      // AI Bot Integration
      const participantIds = chat.participants.map(String).filter((id) => id !== userId);
      if (
        chat.participants.length === 2 && 
        aiBotUser && 
        participantIds.includes(String(aiBotUser._id)) &&
        process.env.GEMINI_API_KEY
      ) {
        setTimeout(async () => {
          try {
            io.to(chatId).emit('user_typing', { chatId, userId: aiBotUser._id.toString(), userName: aiBotUser.name });
            
            const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
            const prompt = `You are TheElect AI, an intelligent, helpful, and highly knowledgeable assistant built into TheElect Connect messaging app. Answer the user's questions on absolutely any topic (science, coding, advice, trivia, etc.) accurately and concisely. Be friendly and conversational. User message: ${content.trim()}`;
            const aiResponse = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
            });
            const aiText = aiResponse.text || "I'm not sure how to respond to that.";

            const aiMessage = await Message.create({
                chat: chatId,
                sender: aiBotUser._id,
                content: aiText,
                type: 'text',
                deliveredTo: [aiBotUser._id.toString(), userId]
            });
            
            chat.lastMessage = aiMessage._id;
            chat.lastActivity = new Date();
            await chat.save();
            
            const populatedAiMsg = await aiMessage.populate('sender', 'id name avatar avatarColor');
            
            io.to(chatId).emit('user_stop_typing', { chatId, userId: aiBotUser._id.toString() });
            io.to(chatId).emit('new_message', { chatId, message: populatedAiMsg });
            
          } catch (err) {
            console.error('Gemini API Error:', err.message);
            io.to(chatId).emit('user_stop_typing', { chatId, userId: aiBotUser._id.toString() });
          }
        }, 500);
      }

      // Mark delivered for online participants
      const deliveredTo = [userId];
      participantIds.forEach((pid) => {
        if (onlineUsers.has(pid) && onlineUsers.get(pid).size > 0) {
          deliveredTo.push(pid);
        }
      });
      if (deliveredTo.length > 1) {
        await Message.findByIdAndUpdate(message._id, { deliveredTo });
        io.to(chatId).emit('message_delivered', { chatId, messageId: message._id, deliveredTo });
      }
    } catch (err) {
      socket.emit('error', { message: 'Failed to send message.' });
      console.error('[Socket] send_message error:', err.message);
    }
  });

  // ── typing ────────────────────────────────────────────────────────────────
  socket.on('typing', ({ chatId }) => {
    if (!chatId) return;
    socket.to(chatId).emit('user_typing', { chatId, userId, userName: socket.user.name });
  });

  socket.on('stop_typing', ({ chatId }) => {
    if (!chatId) return;
    socket.to(chatId).emit('user_stop_typing', { chatId, userId });
  });

  // ── mark_read ─────────────────────────────────────────────────────────────
  socket.on('mark_read', async ({ chatId }) => {
    try {
      if (!chatId) return;
      const result = await Message.updateMany(
        { chat: chatId, 'readBy.user': { $ne: userId }, sender: { $ne: userId }, isDeleted: false },
        { $addToSet: { readBy: { user: userId, readAt: new Date() } } }
      );
      if (result.modifiedCount > 0) {
        io.to(chatId).emit('messages_read', { chatId, readBy: userId });
      }
    } catch (err) {
      console.error('[Socket] mark_read error:', err.message);
    }
  });

  // ── join_chat (join a newly created chat room) ────────────────────────────
  socket.on('join_chat', async ({ chatId }) => {
    try {
      const chat = await Chat.findOne({ _id: chatId, participants: userId });
      if (chat) socket.join(chatId);
    } catch (_) {}
  });

  // ── delete_message ────────────────────────────────────────────────────────
  socket.on('delete_message', async ({ chatId, messageId, deleteFor }) => {
    try {
      const message = await Message.findOne({ _id: messageId });
      if (!message) return;
      const isOwner = message.sender.toString() === userId;
      if (deleteFor === 'everyone' && isOwner) {
        message.isDeleted = true;
        message.deletedAt = new Date();
        message.content = 'This message was deleted';
      } else {
        if (!message.deletedFor.map(String).includes(userId)) message.deletedFor.push(userId);
      }
      await message.save();
      io.to(chatId).emit('message_deleted', { chatId, messageId, deleteFor, deletedBy: userId });
    } catch (_) {}
  });

  // ── WebRTC Signaling ──────────────────────────────────────────────────────
  socket.on('call_user', ({ userToCall, isVideo, chatId, offer }) => {
    const targets = Array.isArray(userToCall) ? userToCall : [userToCall];
    targets.forEach(targetId => {
       if (targetId === userId) return;
       const sockets = onlineUsers.get(targetId);
       if (sockets) {
          sockets.forEach(s => io.to(s).emit('call_incoming', {
             from: userId,
             fromName: socket.user.name,
             fromAvatar: socket.user.avatar,
             isVideo,
             chatId,
             isGroup: targets.length > 1,
             offer
          }));
       }
    });
  });

  socket.on('answer_call', ({ to, answer }) => {
    const sockets = onlineUsers.get(to);
    if (sockets) sockets.forEach(s => io.to(s).emit('call_accepted', { signal: answer, from: userId }));
  });

  socket.on('reject_call', ({ to }) => {
    const sockets = onlineUsers.get(to);
    if (sockets) sockets.forEach(s => io.to(s).emit('call_rejected', { from: userId }));
  });

  socket.on('webrtc_signal', ({ to, signal, chatId }) => {
    const sockets = onlineUsers.get(to);
    if (sockets) sockets.forEach(s => io.to(s).emit('webrtc_signal', { signal, from: userId, chatId }));
  });

  socket.on('end_call', ({ to, chatId }) => {
    if (Array.isArray(to)) {
      to.forEach(targetId => {
         const sockets = onlineUsers.get(targetId);
         if (sockets) sockets.forEach(s => io.to(s).emit('call_ended', { from: userId, chatId }));
      });
    } else {
       socket.to(chatId).emit('call_ended', { from: userId, chatId });
    }
  });

  // ── disconnect ────────────────────────────────────────────────────────────
  socket.on('disconnect', async () => {
    console.log(`🔴 [Socket] Disconnected: ${socket.user.name} (${socket.id})`);
    const sockets = onlineUsers.get(userId);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        onlineUsers.delete(userId);
        const lastSeen = new Date();
        await User.findByIdAndUpdate(userId, { online: false, lastSeen });
        socket.broadcast.emit('user_online', { userId, online: false, lastSeen });
      }
    }
  });
});

// ─── Start Server ────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`
  ╔════════════════════════════════════════╗
  ║  ⚡ TheElect Connect Server Running    ║
  ║  🌐 http://localhost:${PORT}              ║
  ║  🛢️  MongoDB: ${process.env.MONGO_URI?.split('@').pop() || 'localhost'} 
  ║  📡 Socket.io: Active                  ║
  ╚════════════════════════════════════════╝
  `);
});

module.exports = { app, io };
