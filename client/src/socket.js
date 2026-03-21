// ─── Socket.IO Client Wrapper ─────────────────────────────────────────────────
import { io } from 'socket.io-client';
import { Auth, API } from './api.js';

let socket = null;
let eventHandlers = {};

export const SocketClient = {
  connect(accessToken) {
    if (socket?.connected) return;
    socket = io('/', {
      auth: { token: accessToken },
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      eventHandlers.onConnect?.();
    });

    socket.on('disconnect', (reason) => {
      eventHandlers.onDisconnect?.(reason);
    });

    socket.on('connect_error', async (err) => {
      if (err.message.includes('expired') || err.message.includes('Invalid')) {
        const refreshed = await API.refreshToken();
        if (refreshed) {
          socket.auth.token = Auth.getAccessToken();
          socket.connect();
        }
      }
    });

    socket.on('new_message', (data) => eventHandlers.onNewMessage?.(data));
    socket.on('user_typing', (data) => eventHandlers.onUserTyping?.(data));
    socket.on('user_stop_typing', (data) => eventHandlers.onUserStopTyping?.(data));
    socket.on('user_online', (data) => eventHandlers.onUserOnline?.(data));
    socket.on('messages_read', (data) => eventHandlers.onMessagesRead?.(data));
    socket.on('message_delivered', (data) => eventHandlers.onMessageDelivered?.(data));
    socket.on('message_deleted', (data) => eventHandlers.onMessageDeleted?.(data));
    socket.on('call_incoming', (data) => eventHandlers.onCallIncoming?.(data));
    socket.on('call_accepted', (data) => eventHandlers.onCallAccepted?.(data));
    socket.on('call_rejected', (data) => eventHandlers.onCallRejected?.(data));
    socket.on('call_ended', (data) => eventHandlers.onCallEnded?.(data));
    socket.on('webrtc_signal', (data) => eventHandlers.onWebRTCSignal?.(data));
  },

  disconnect() { if (socket) { socket.disconnect(); socket = null; } },
  on(event, handler) { eventHandlers[event] = handler; },
  off(event) { delete eventHandlers[event]; },
  typing: (chatId) => socket?.connected && socket.emit('typing', { chatId }),
  stopTyping: (chatId) => socket?.connected && socket.emit('stop_typing', { chatId }),
  markRead: (chatId) => socket?.connected && socket.emit('mark_read', { chatId }),
  joinChat: (chatId) => socket?.connected && socket.emit('join_chat', { chatId }),
  deleteMessage: (chatId, messageId, deleteFor = 'me') =>
    socket?.connected && socket.emit('delete_message', { chatId, messageId, deleteFor }),
  callUser: (payload) => socket?.connected && socket.emit('call_user', payload),
  answerCall: (payload) => socket?.connected && socket.emit('answer_call', payload),
  rejectCall: (payload) => socket?.connected && socket.emit('reject_call', payload),
  endCall: (payload) => socket?.connected && socket.emit('end_call', payload),
  sendSignal: (payload) => socket?.connected && socket.emit('webrtc_signal', payload),
  isConnected: () => !!socket?.connected,
};

export default SocketClient;
