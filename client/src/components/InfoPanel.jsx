import React from 'react';
import { useChat } from '../context/ChatContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function getChatContact(chat, currentUser) {
  if (!chat) return null;
  if (chat.isGroup) return { name: chat.name, isGroup: true };
  const other = chat.participants?.find(p => (p._id || p.id) !== (currentUser?._id || currentUser?.id));
  return other ? { ...other, name: other.name || 'Unknown' } : null;
}

export default function InfoPanel({ open, onClose }) {
  const { currentUser } = useAuth();
  const { chats, currentChatId } = useChat();
  const currentChat = chats.find(c => c._id === currentChatId);
  const contact = getChatContact(currentChat, currentUser);

  if (!currentChat) return null;

  const initials = (contact?.name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div className={`info-panel ${open ? 'open' : ''}`}>
      <div className="info-header">
        <button className="icon-btn" onClick={onClose}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
        <span>{currentChat?.isGroup ? 'Group Info' : 'Contact Info'}</span>
      </div>
      <div className="info-avatar-section">
        <div className="avatar lg" style={{ background: contact?.avatarColor || '#00b4d8' }}>
          {contact?.avatarUrl ? <img src={contact.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : initials}
        </div>
        <h2>{contact?.name || 'Unknown'}</h2>
        {contact?.online && !currentChat?.isGroup && <span style={{ color: 'var(--success)', fontSize: 13 }}>● Online</span>}
      </div>
      {contact?.email && (
        <div className="info-section"><h3>Email</h3><div className="info-text">{contact.email}</div></div>
      )}
      {contact?.bio && (
        <div className="info-section"><h3>About</h3><div className="info-text">{contact.bio}</div></div>
      )}
      {currentChat?.isGroup && (
        <div className="info-section">
          <h3>Participants ({currentChat.participants?.length})</h3>
          {currentChat.participants?.map(p => (
            <div key={p._id || p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <div className="avatar" style={{ background: p.avatarColor || '#00b4d8', width: 32, height: 32, fontSize: 12 }}>
                {p.name?.charAt(0).toUpperCase()}
              </div>
              <span style={{ fontSize: 14 }}>{p.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
