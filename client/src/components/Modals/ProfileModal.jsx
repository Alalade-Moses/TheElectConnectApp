import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { API, Auth } from '../../api.js';

export default function ProfileModal({ onClose }) {
  const { currentUser, setCurrentUser } = useAuth();
  const [name, setName] = useState(currentUser?.name || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(currentUser?.avatarUrl || null);

  const save = async () => {
    setSaving(true);
    try {
      const res = await API.updateProfile({ name, bio });
      const data = await res.json();
      if (data.success) {
        setCurrentUser(data.user);
        Auth.setSession(Auth.getAccessToken(), Auth.getRefreshToken(), data.user);
        onClose();
      }
    } catch (_) {}
    setSaving(false);
  };

  const handleAvatar = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    const fd = new FormData(); fd.append('avatar', file);
    try {
      const res = await API.updateAvatar(fd);
      const data = await res.json();
      if (data.success) {
        setCurrentUser(data.user);
        Auth.setSession(Auth.getAccessToken(), Auth.getRefreshToken(), data.user);
      }
    } catch (_) {}
  };

  const initials = (currentUser?.name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div className="modal-overlay open" onClick={onClose}>
      <div className="modal" style={{ width: 400 }} onClick={e => e.stopPropagation()}>
        <h2>My Profile</h2>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <div className="avatar xl" style={{ background: currentUser?.avatarColor || 'var(--cyan)', cursor: 'pointer' }} onClick={() => document.getElementById('profileAvatarInput').click()}>
            {preview ? <img src={preview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : initials}
          </div>
          <input type="file" id="profileAvatarInput" accept="image/*" style={{ display: 'none' }} onChange={handleAvatar} />
          <button className="btn btn-ghost" style={{ fontSize: 12, padding: '6px 12px' }} onClick={() => document.getElementById('profileAvatarInput').click()}>Change Picture</button>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label className="form-label">Your Name</label>
          <input className="form-input" value={name} onChange={e => setName(e.target.value)} />
        </div>
        <div style={{ marginBottom: 24 }}>
          <label className="form-label">About</label>
          <input className="form-input" value={bio} onChange={e => setBio(e.target.value)} placeholder="Hey there! I'm using TheElect Connect" />
        </div>

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn" style={{ background: 'var(--cyan)', color: 'white', borderRadius: 8 }} onClick={save} disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
