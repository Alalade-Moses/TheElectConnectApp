import React, { useState, useCallback } from 'react';
import { useChat } from '../../context/ChatContext.jsx';
import { API } from '../../api.js';

export default function NewGroupModal({ onClose }) {
  const { openChat, setChats } = useChat();
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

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

  const toggle = (user) => {
    const id = user._id || user.id;
    setSelected(prev => prev.find(u => (u._id || u.id) === id) ? prev.filter(u => (u._id || u.id) !== id) : [...prev, user]);
  };

  const create = async () => {
    if (!name.trim() || selected.length === 0) return;
    setCreating(true);
    try {
      const res = await API.createGroup({ name: name.trim(), participantIds: selected.map(u => u._id || u.id) });
      const data = await res.json();
      if (data.success) {
        setChats(prev => [data.chat, ...prev]);
        openChat(data.chat._id);
        onClose();
      }
    } catch (_) {}
    setCreating(false);
  };

  return (
    <div className="modal-overlay open" onClick={onClose}>
      <div className="modal" style={{ width: 460 }} onClick={e => e.stopPropagation()}>
        <h2>Create New Group</h2>
        <input className="search-input" style={{ width: '100%', background: 'var(--navy-3)', padding: '10px 12px', fontSize: 16, borderBottom: '2px solid var(--cyan)', borderRadius: '8px 8px 0 0', marginBottom: 16 }} placeholder="Group Subject" value={name} onChange={e => setName(e.target.value)} />

        {selected.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            {selected.map(u => (
              <div key={u._id||u.id} style={{ background: 'rgba(0,180,216,0.15)', color: 'var(--cyan)', padding: '4px 10px', borderRadius: 20, fontSize: 13, cursor: 'pointer' }} onClick={() => toggle(u)}>
                {u.name} ×
              </div>
            ))}
          </div>
        )}

        <div className="search-box" style={{ marginBottom: 12 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input className="search-input" placeholder="Search contacts..." value={query} onChange={e => search(e.target.value)} />
        </div>

        <div style={{ maxHeight: 200, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8 }}>
          {results.map(user => {
            const id = user._id || user.id;
            const isSelected = !!selected.find(u => (u._id || u.id) === id);
            return (
              <div key={id} className="chat-item" style={{ borderRadius: 0 }} onClick={() => toggle(user)}>
                <div className="avatar" style={{ background: user.avatarColor || '#00b4d8', flexShrink: 0 }}>
                  {user.name?.charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, color: 'var(--white)' }}>{user.name}</div>
                </div>
                {isSelected && <span style={{ color: 'var(--cyan)', fontSize: 18 }}>✓</span>}
              </div>
            );
          })}
        </div>

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn" style={{ background: 'var(--cyan)', color: 'white', borderRadius: 8 }} disabled={!name.trim() || selected.length === 0 || creating} onClick={create}>
            {creating ? 'Creating...' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
}
