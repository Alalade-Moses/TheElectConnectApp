import React, { useState, useCallback } from 'react';
import { useChat } from '../../context/ChatContext.jsx';
import { API } from '../../api.js';

export default function NewChatModal({ onClose }) {
  const { openChat, setChats } = useChat();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const search = useCallback(async (q) => {
    setQuery(q);
    if (q.trim().length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const res = await API.searchUsers(q);
      const data = await res.json();
      setResults(data.success ? data.users : []);
    } catch (_) {}
    setLoading(false);
  }, []);

  const startChat = async (user) => {
    try {
      const res = await API.createChat({ participantId: user._id || user.id });
      const data = await res.json();
      if (data.success) {
        setChats(prev => {
          const exists = prev.find(c => c._id === data.chat._id);
          return exists ? prev : [data.chat, ...prev];
        });
        openChat(data.chat._id);
        onClose();
      }
    } catch (_) {}
  };

  return (
    <div className="modal-overlay open" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>New Chat</h2>
        <div className="search-box" style={{ marginBottom: 12 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input className="search-input" placeholder="Search users by name or email..." value={query} onChange={e => search(e.target.value)} autoFocus />
        </div>
        <div style={{ maxHeight: 300, overflowY: 'auto' }}>
          {loading && <div style={{ textAlign: 'center', padding: 20, color: 'var(--muted)' }}>Searching...</div>}
          {results.map(user => (
            <div key={user._id || user.id} className="chat-item" onClick={() => startChat(user)} style={{ borderRadius: 8 }}>
              <div className="avatar" style={{ background: user.avatarColor || '#00b4d8', flexShrink: 0 }}>
                {user.avatarUrl ? <img src={user.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : (user.name?.charAt(0) || '?').toUpperCase()}
              </div>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--white)' }}>{user.name}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>{user.email}</div>
              </div>
            </div>
          ))}
          {!loading && query.length >= 2 && results.length === 0 && (
            <div style={{ textAlign: 'center', padding: 20, color: 'var(--muted)' }}>No users found</div>
          )}
        </div>
        <div className="modal-actions"><button className="btn btn-ghost" onClick={onClose}>Cancel</button></div>
      </div>
    </div>
  );
}
