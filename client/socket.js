// ─── TheElect Connect Socket.io Client ───────────────────────────────────────
'use strict';

let socket = null;

const SocketClient = {
  connect(accessToken) {
    if (socket?.connected) return;

    socket = io('/', {
      auth: { token: accessToken },
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('🟢 [Socket] Connected:', socket.id);
      if (window.onSocketConnect) window.onSocketConnect();
    });

    socket.on('disconnect', (reason) => {
      console.log('🔴 [Socket] Disconnected:', reason);
      if (window.onSocketDisconnect) window.onSocketDisconnect(reason);
    });

    socket.on('connect_error', async (err) => {
      console.error('[Socket] Connection error:', err.message);
      if (err.message === 'Authentication required.' || err.message === 'Invalid or expired token.') {
        // Automatically recover socket if token expired
        if (window.API && window.Auth) {
          const refreshed = await window.API.refreshToken();
          if (refreshed) {
            console.log('🟢 [Socket] Token refreshed, reconnecting...');
            socket.auth.token = window.Auth.getAccessToken();
            socket.connect();
          }
        }
      }
    });

    socket.on('new_message', (data) => {
      if (window.onNewMessage) window.onNewMessage(data);
    });

    socket.on('user_typing', (data) => {
      if (window.onUserTyping) window.onUserTyping(data);
    });

    socket.on('user_stop_typing', (data) => {
      if (window.onUserStopTyping) window.onUserStopTyping(data);
    });

    socket.on('user_online', (data) => {
      if (window.onUserOnline) window.onUserOnline(data);
    });

    socket.on('messages_read', (data) => {
      if (window.onMessagesRead) window.onMessagesRead(data);
    });

    socket.on('message_delivered', (data) => {
      if (window.onMessageDelivered) window.onMessageDelivered(data);
    });

    socket.on('message_deleted', (data) => {
      if (window.onMessageDeleted) window.onMessageDeleted(data);
    });
  },

  disconnect() {
    if (socket) { socket.disconnect(); socket = null; }
  },

  sendMessage(chatId, content, type = 'text', replyTo = null) {
    if (!socket?.connected) return;
    socket.emit('send_message', { chatId, content, type, replyTo });
  },

  typing(chatId) {
    if (!socket?.connected) return;
    socket.emit('typing', { chatId });
  },

  stopTyping(chatId) {
    if (!socket?.connected) return;
    socket.emit('stop_typing', { chatId });
  },

  markRead(chatId) {
    if (!socket?.connected) return;
    socket.emit('mark_read', { chatId });
  },

  joinChat(chatId) {
    if (!socket?.connected) return;
    socket.emit('join_chat', { chatId });
  },

  deleteMessage(chatId, messageId, deleteFor = 'me') {
    if (!socket?.connected) return;
    socket.emit('delete_message', { chatId, messageId, deleteFor });
  },

  isConnected: () => !!socket?.connected,
};

window.SocketClient = SocketClient;
