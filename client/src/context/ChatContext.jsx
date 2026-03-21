import React, {
  createContext, useContext, useState, useCallback, useRef, useEffect
} from 'react';
import { useAuth } from './AuthContext.jsx';
import { API } from '../api.js';
import SocketClient from '../socket.js';

const ChatContext = createContext(null);
export const useChat = () => useContext(ChatContext);

export function ChatProvider({ children }) {
  const { currentUser } = useAuth();
  const [chats, setChats] = useState([]);
  const [messages, setMessages] = useState({}); // { chatId: [msg, ...] }
  const [currentChatId, setCurrentChatId] = useState(null);
  const [typingMap, setTypingMap] = useState({}); // { chatId: userName }
  const [toast, setToast] = useState(null);
  const typingTimers = useRef({});

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadChats = useCallback(async () => {
    try {
      const res = await API.getChats();
      const data = await res.json();
      if (data.success) setChats(data.chats);
    } catch (_) { showToast('Failed to load chats'); }
  }, [showToast]);

  const loadMessages = useCallback(async (chatId) => {
    try {
      const res = await API.getMessages(chatId);
      const data = await res.json();
      if (data.success) {
        setMessages(prev => ({ ...prev, [chatId]: data.messages }));
      }
    } catch (_) { showToast('Failed to load messages'); }
  }, [showToast]);

  const openChat = useCallback(async (chatId) => {
    setCurrentChatId(chatId);
    setChats(prev => prev.map(c => c._id === chatId ? { ...c, unreadCount: 0 } : c));
    await loadMessages(chatId);
    SocketClient.markRead(chatId);
    SocketClient.joinChat(chatId);
  }, [loadMessages]);

  const sendMessage = useCallback(async (chatId, text) => {
    const tempId = `temp_${Date.now()}`;
    const tempMsg = {
      _id: tempId,
      sender: { id: currentUser?.id, _id: currentUser?._id, name: currentUser?.name, avatarColor: currentUser?.avatarColor },
      content: text,
      createdAt: new Date(),
      status: 'sent',
    };
    setMessages(prev => ({ ...prev, [chatId]: [...(prev[chatId] || []), tempMsg] }));
    try {
      const res = await API.sendMessage(chatId, { content: text });
      const data = await res.json();
      if (data.success) {
        setMessages(prev => ({
          ...prev,
          [chatId]: (prev[chatId] || []).map(m => m._id === tempId ? { ...data.message, status: 'delivered' } : m),
        }));
        setChats(prev => prev.map(c => c._id === chatId ? { ...c, lastMessage: data.message, lastActivity: new Date() } : c));
        playSound('send');
      }
    } catch (_) {
      setMessages(prev => ({ ...prev, [chatId]: (prev[chatId] || []).filter(m => m._id !== tempId) }));
      showToast('Message failed to send');
    }
  }, [currentUser, showToast]);

  // Update badge
  useEffect(() => {
    const total = chats.reduce((s, c) => s + (c.unreadCount || 0), 0);
    if ('setAppBadge' in navigator) {
      total > 0 ? navigator.setAppBadge(total).catch(() => {}) : navigator.clearAppBadge().catch(() => {});
    }
  }, [chats]);

  // Socket event wiring
  useEffect(() => {
    if (!currentUser) return;

    SocketClient.on('onNewMessage', ({ chatId, message }) => {
      setMessages(prev => {
        const existing = prev[chatId] || [];
        if (existing.find(m => m._id === message._id)) return prev;
        return { ...prev, [chatId]: [...existing, message] };
      });
      setChats(prev => prev.map(c => {
        if (c._id !== chatId) return c;
        const isOpen = chatId === currentChatId; // Note: stale closure, using ref below
        return { ...c, lastMessage: message, lastActivity: new Date(), unreadCount: (c.unreadCount || 0) + (isOpen ? 0 : 1) };
      }));
      if (chatId !== currentChatId) {
        playSound('receive');
        if (Notification.permission === 'granted') {
          new Notification(`TheElect Connect – ${message.sender?.name || 'Someone'}`, {
            body: message.content,
            icon: '/icons/icon-192x192.png',
          });
        }
      } else {
        if (message.sender?._id !== currentUser?._id && message.sender?.id !== currentUser?.id) playSound('receive');
      }
    });

    SocketClient.on('onMessagesRead', ({ chatId }) => {
      setMessages(prev => ({
        ...prev,
        [chatId]: (prev[chatId] || []).map(m =>
          m.sender?.id === (currentUser?.id || currentUser?._id) ? { ...m, status: 'read' } : m
        ),
      }));
    });

    SocketClient.on('onMessageDeleted', ({ chatId, messageId, deleteFor, deletedBy }) => {
      const myId = currentUser?.id || currentUser?._id;
      setMessages(prev => {
        const msgs = prev[chatId] || [];
        if (deleteFor === 'me' && deletedBy === myId) {
          return { ...prev, [chatId]: msgs.filter(m => m._id !== messageId) };
        }
        return { ...prev, [chatId]: msgs.map(m => m._id === messageId ? { ...m, isDeleted: true, content: 'This message was deleted' } : m) };
      });
    });

    SocketClient.on('onUserOnline', ({ userId, online, lastSeen }) => {
      setChats(prev => prev.map(c => {
        if (c.isGroup) return c;
        return {
          ...c,
          participants: c.participants?.map(p =>
            (p._id === userId || p.id === userId) ? { ...p, online, lastSeen: lastSeen || p.lastSeen } : p
          ),
        };
      }));
    });

    SocketClient.on('onUserTyping', ({ chatId, userId, userName }) => {
      if (userId === (currentUser?.id || currentUser?._id)) return;
      setTypingMap(prev => ({ ...prev, [chatId]: userName }));
      clearTimeout(typingTimers.current[chatId]);
      typingTimers.current[chatId] = setTimeout(() => {
        setTypingMap(prev => { const n = { ...prev }; delete n[chatId]; return n; });
      }, 3000);
    });

    SocketClient.on('onUserStopTyping', ({ chatId }) => {
      setTypingMap(prev => { const n = { ...prev }; delete n[chatId]; return n; });
    });

    return () => {
      ['onNewMessage','onMessagesRead','onMessageDeleted','onUserOnline','onUserTyping','onUserStopTyping'].forEach(e => SocketClient.off(e));
    };
  }, [currentUser, currentChatId]);

  return (
    <ChatContext.Provider value={{
      chats, setChats, messages, setMessages,
      currentChatId, setCurrentChatId,
      typingMap, toast, showToast,
      loadChats, loadMessages, openChat, sendMessage,
    }}>
      {children}
    </ChatContext.Provider>
  );
}

// ── Web Audio synth ───────────────────────────────────────────────────────────
function playSound(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    if (type === 'send') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(700, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.1);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(500, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.2);
    }
  } catch (_) {}
}
