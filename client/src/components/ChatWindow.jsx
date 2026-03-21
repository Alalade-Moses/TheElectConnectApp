import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useChat } from '../context/ChatContext.jsx';
import MessageBubble from './MessageBubble.jsx';
import EmojiPicker from './EmojiPicker.jsx';
import { API } from '../api.js';
import SocketClient from '../socket.js';

const fmtTime = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

function getChatContact(chat, currentUser) {
  if (!chat) return null;
  if (chat.isGroup) return { name: chat.name, isGroup: true };
  const other = chat.participants?.find(p => (p._id || p.id) !== (currentUser?._id || currentUser?.id));
  if (!other) return null;
  const name = other.name || 'Unknown';
  return { ...other, name, initials: name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) };
}

const EMOJIS = {
  '😀': ['😀','😃','😄','😁','😆','😅','🤣','😂','🙂','😊','😇','🥰','😍','😘','😏','😒','🙄','😬'],
  '❤️': ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','💔','❣️','💕','💞','💓','💗','💖','💘'],
  '👍': ['👍','👎','👊','✊','👏','🙌','🤝','🙏','✌️','🤞','🤟','👌','💪','🦾'],
  '🐶': ['🐶','🐱','🐭','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐸','🦄'],
  '🍎': ['🍎','🍊','🍋','🍇','🍓','🍒','🍑','🥭','🍍','🥝','🍕','🍔','🍟','🌮','🍰','🎂'],
  '⚽': ['⚽','🏀','🏈','⚾','🎾','🏐','🏉','🎱','🏓','🏸','⛳','🎯','🎳'],
};

export default function ChatWindow({ onInfoPanel, onBack }) {
  const { currentUser } = useAuth();
  const { chats, messages, currentChatId, setCurrentChatId, typingMap, sendMessage, loadMessages } = useChat();
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [ctxMenu, setCtxMenu] = useState({ open: false, x: 0, y: 0, msg: null });
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimer = useRef(null);
  const mediaRecorderRef = useRef(null);
  const fileInputRef = useRef(null);

  const currentChat = chats.find(c => c._id === currentChatId);
  const contact = getChatContact(currentChat, currentUser);
  const chatMessages = messages[currentChatId] || [];
  const isMobile = window.innerWidth <= 900;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length, currentChatId]);

  useEffect(() => {
    if (currentChatId) setTimeout(() => inputRef.current?.focus(), 100);
  }, [currentChatId]);

  const handleType = (e) => {
    setText(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 130) + 'px';
    SocketClient.typing(currentChatId);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => SocketClient.stopTyping(currentChatId), 1000);
  };

  const handleSend = async () => {
    const t = text.trim();
    if (!t || !currentChatId) return;
    setText('');
    if (inputRef.current) { inputRef.current.style.height = 'auto'; }
    await sendMessage(currentChatId, t);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file || !currentChatId) return;
    const fd = new FormData(); fd.append('file', file);
    try {
      const res = await API.uploadFile(currentChatId, fd);
      const data = await res.json();
      if (data.success) { await loadMessages(currentChatId); }
    } catch (_) {}
    e.target.value = '';
  };

  const handleVoice = async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = e => chunks.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const fd = new FormData(); fd.append('voice', blob, 'voice.webm');
        try {
          const res = await API.uploadVoiceNote(currentChatId, fd);
          const data = await res.json();
          if (data.success) loadMessages(currentChatId);
        } catch (_) {}
      };
      mr.start();
      setRecording(true);
    } catch (_) {}
  };

  const handleCtxMenu = (e, msg) => {
    e.preventDefault();
    setCtxMenu({ open: true, x: Math.min(e.clientX, window.innerWidth - 180), y: Math.min(e.clientY, window.innerHeight - 180), msg });
  };

  const handleDelete = (type) => {
    if (!ctxMenu.msg) return;
    SocketClient.deleteMessage(currentChatId, ctxMenu.msg._id, type);
    setCtxMenu({ open: false, x: 0, y: 0, msg: null });
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(ctxMenu.msg?.content || '');
    setCtxMenu({ open: false, x: 0, y: 0, msg: null });
  };

  const handleBack = () => {
    setCurrentChatId(null);
  };

  // Group messages by date
  const grouped = [];
  let lastDate = '';
  for (const msg of chatMessages) {
    const d = new Date(msg.createdAt).toDateString();
    if (d !== lastDate) { grouped.push({ type: 'separator', date: d, id: d }); lastDate = d; }
    grouped.push({ type: 'message', msg, id: msg._id });
  }

  if (!currentChatId) {
    return (
      <div className="welcome-screen" style={{ flex: 1 }}>
        <div className="welcome-logo">⚡</div>
        <h2>TheElect Connect</h2>
        <p>Select a conversation to start messaging</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13, marginTop: 8 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          End-to-end encrypted messaging
        </div>
      </div>
    );
  }

  const isTyping = typingMap[currentChatId];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%' }} onClick={() => { if(ctxMenu.open) setCtxMenu({open:false,x:0,y:0,msg:null}); if(chatMenuOpen) setChatMenuOpen(false); }}>
      {/* Header */}
      <div className="chat-header">
        {isMobile && (
          <button className="icon-btn" onClick={handleBack}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
        )}
        <div className="chat-item-avatar" onClick={onInfoPanel} style={{ cursor: 'pointer' }}>
          <div className="avatar md" style={{ background: contact?.avatarColor || '#00b4d8' }}>
            {contact?.avatarUrl ? <img src={contact.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : (contact?.initials || '?')}
          </div>
          {contact?.online && !currentChat?.isGroup && <div className="online-dot" />}
        </div>
        <div className="chat-header-info" onClick={onInfoPanel}>
          <div className="chat-header-name">{contact?.name || 'Chat'}</div>
          <div className={`chat-header-status ${contact?.online && !currentChat?.isGroup ? 'online' : ''}`}>
            {currentChat?.isGroup
              ? `${currentChat.participants?.length || 0} members`
              : contact?.online ? 'online' : 'offline'}
          </div>
        </div>
        <div className="chat-header-actions">
          <div className="dropdown">
            <button className="icon-btn" onClick={e => { e.stopPropagation(); setChatMenuOpen(p => !p); }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>
            </button>
            {chatMenuOpen && (
              <div className="dropdown-menu open">
                <div className="dropdown-item" onClick={() => { onInfoPanel(); setChatMenuOpen(false); }}>Contact info</div>
                <div className="dropdown-item" style={{ color: 'var(--cyan)' }} onClick={() => window.location.reload(true)}>Force Refresh App</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="messages-area">
        {grouped.map(item =>
          item.type === 'separator'
            ? <div key={item.id} className="date-separator"><div className="date-chip">{item.date}</div></div>
            : <MessageBubble key={item.id} msg={item.msg} currentUser={currentUser} isGroup={currentChat?.isGroup} onContextMenu={handleCtxMenu} />
        )}
        {isTyping && (
          <div className="message-wrapper received">
            <div className="typing-indicator">
              <div className="typing-bubble">
                <div className="typing-dot"/><div className="typing-dot"/><div className="typing-dot"/>
              </div>
              {currentChat?.isGroup && <span className="typing-name">{isTyping} is typing</span>}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="chat-input-area">
        <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={handleFile} />
        <div className="input-container">
          <button className="emoji-btn" onClick={e => { e.stopPropagation(); setShowEmoji(p => !p); }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
          </button>
          <textarea ref={inputRef} className="message-input" placeholder="Type a message..." rows={1} maxLength={4096} value={text} onChange={handleType} onKeyDown={handleKeyDown} onClick={() => setShowEmoji(false)} />
          <button className="attach-btn" onClick={() => fileInputRef.current?.click()}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
          </button>
        </div>
        {text.trim() ? (
          <button className="send-btn" onClick={handleSend}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          </button>
        ) : (
          <button className={`mic-btn ${recording ? 'recording' : ''}`} onClick={handleVoice} style={recording ? { background: 'var(--error)', animation: 'pulse 1s infinite' } : {}}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
          </button>
        )}
      </div>

      {/* Emoji Picker */}
      {showEmoji && (
        <EmojiPicker
          emojis={EMOJIS}
          onPick={(e) => { setText(p => p + e); setShowEmoji(false); inputRef.current?.focus(); }}
          onClose={() => setShowEmoji(false)}
        />
      )}

      {/* Context Menu */}
      {ctxMenu.open && (
        <div className="context-menu open" style={{ left: ctxMenu.x, top: ctxMenu.y }} onClick={e => e.stopPropagation()}>
          <div className="context-menu-item" onClick={handleCopy}>📋 Copy</div>
          <div className="context-menu-item danger" onClick={() => handleDelete('me')}>🗑 Delete for me</div>
          {(ctxMenu.msg?.sender?.id === (currentUser?.id || currentUser?._id) || ctxMenu.msg?.sender?._id === (currentUser?.id || currentUser?._id)) && (
            <div className="context-menu-item danger" onClick={() => handleDelete('everyone')}>🗑 Delete for everyone</div>
          )}
        </div>
      )}
    </div>
  );
}
