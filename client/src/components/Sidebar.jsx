import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useChat } from '../context/ChatContext.jsx';
import Avatar from './Avatar.jsx';
import SocketClient from '../socket.js';

const fmtTime = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const diff = now - d;
  if (diff < 86400000) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (diff < 604800000) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: '2-digit' });
};

function getChatContact(chat, currentUser) {
  if (!chat) return null;
  if (chat.isGroup) return { name: chat.name, isGroup: true, avatarColor: '#00b4d8', initials: (chat.name || 'G').charAt(0).toUpperCase() };
  const other = chat.participants?.find(p => (p._id || p.id) !== (currentUser?._id || currentUser?.id));
  if (!other) return null;
  const name = other.name || 'Unknown';
  const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  return { ...other, name, initials };
}

export default function Sidebar({ isMobileHidden, onNewChat, onNewGroup, onProfile, onStatusUpload }) {
  const { currentUser, logout } = useAuth();
  const { chats, openChat, currentChatId } = useChat();
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('chats');
  const [menuOpen, setMenuOpen] = useState(false);

  const myInitials = (currentUser?.name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  const filtered = chats.filter(c => {
    const contact = getChatContact(c, currentUser);
    return (contact?.name || '').toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className={`sidebar ${isMobileHidden ? 'mobile-hidden' : ''}`}>
      {/* Header */}
      <div className="sidebar-header">
        <div className="avatar" style={{ background: currentUser?.avatarColor || '#00b4d8', cursor: 'pointer' }} onClick={onProfile}>
          {currentUser?.avatarUrl ? <img src={currentUser.avatarUrl} alt="" /> : myInitials}
        </div>
        <div className="brand-name">TheElect Connect</div>
        <div className="sidebar-header-actions">
          <button className="icon-btn" onClick={onNewChat} title="New Chat">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
          </button>
          <div className="dropdown">
            <button className="icon-btn" onClick={() => setMenuOpen(p => !p)} title="Menu">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>
            </button>
            {menuOpen && (
              <div className="dropdown-menu open" onClick={() => setMenuOpen(false)}>
                <div className="dropdown-item" onClick={onNewGroup}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                  New Group
                </div>
                <div className="dropdown-item" onClick={onProfile}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  My Profile
                </div>
                <div className="dropdown-item" onClick={() => { Notification.requestPermission(); }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                  Notifications
                </div>
                <div className="dropdown-item" style={{ color: 'var(--cyan)' }} onClick={() => window.location.reload(true)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                  Force Refresh App
                </div>
                <div className="dropdown-item danger" onClick={logout}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                  Sign Out
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="search-container">
        <div className="search-box">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input className="search-input" type="text" placeholder="Search or start new chat" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {['chats','status'].map(t => (
          <button key={t} className={`tab-btn ${tab===t?'active':''}`} onClick={() => setTab(t)}>{t.toUpperCase()}</button>
        ))}
      </div>

      {/* Chat List */}
      <div className="chat-list">
        {tab === 'chats' && (
          filtered.length === 0
            ? <div className="loading-state"><p style={{ color: 'var(--muted)' }}>{chats.length ? 'No results' : 'No chats yet'}</p></div>
            : filtered.map(chat => {
                const c = getChatContact(chat, currentUser);
                const isActive = chat._id === currentChatId;
                const lastMsg = chat.lastMessage;
                return (
                  <div key={chat._id} className={`chat-item ${isActive ? 'active' : ''}`} onClick={() => openChat(chat._id)}>
                    <div className="chat-item-avatar">
                      <div className="avatar" style={{ background: c?.avatarColor || '#00b4d8' }}>
                        {c?.avatarUrl ? <img src={c.avatarUrl} alt="" /> : (c?.initials || '?')}
                      </div>
                      {c?.online && !chat.isGroup && <div className="online-dot" />}
                    </div>
                    <div className="chat-item-info">
                      <div className="chat-item-top">
                        <span className="chat-item-name">{c?.name || 'Unknown'}</span>
                        <span className="chat-item-time">{fmtTime(lastMsg?.createdAt || chat.lastActivity)}</span>
                      </div>
                      <div className="chat-item-bottom">
                        <span className="chat-item-preview">{lastMsg?.isDeleted ? '🗑 Message deleted' : lastMsg?.content || 'No messages yet'}</span>
                        {(chat.unreadCount || 0) > 0 && <span className="unread-badge">{chat.unreadCount}</span>}
                      </div>
                    </div>
                  </div>
                );
              })
        )}
        {tab === 'status' && (
          <div style={{ padding: 20, color: 'var(--muted)', textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>📷</div>
            <p>Share a photo or video status</p>
            <button className="btn" style={{ marginTop: 16, background: 'var(--cyan)', color: 'white', borderRadius: 8, padding: '10px 20px' }} onClick={onStatusUpload}>
              Post Status
            </button>
          </div>
        )}
      </div>

      {/* FAB */}
      <button className="fab" onClick={tab === 'status' ? onStatusUpload : onNewChat}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          {tab === 'status' ? <><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></> : <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></>}
        </svg>
      </button>
    </div>
  );
}
