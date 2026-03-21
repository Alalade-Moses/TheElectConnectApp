import React, { useState, useRef } from 'react';
import { useChat } from '../../context/ChatContext.jsx';
import { API, Auth } from '../../api.js';

export default function StatusUploadModal({ onClose }) {
  const { showToast } = useChat();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef();

  const handleFile = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setFile(f);
    setPreview({ url: URL.createObjectURL(f), isVideo: f.type.startsWith('video/') });
  };

  const upload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('media', file);
      fd.append('caption', caption);
      const res = await fetch('/api/status', {
        method: 'POST',
        headers: { Authorization: `Bearer ${Auth.getAccessToken()}` },
        body: fd,
      });
      const data = await res.json();
      if (data.success) { showToast('Status posted! ✨'); onClose(); }
      else showToast(data.message || 'Upload failed');
    } catch (_) { showToast('Network error'); }
    setUploading(false);
  };

  return (
    <div className="modal-overlay open" onClick={onClose}>
      <div className="modal" style={{ width: 400, textAlign: 'center' }} onClick={e => e.stopPropagation()}>
        <h2>Update Status</h2>

        <div style={{ width: '100%', height: 260, background: 'var(--navy-3)', borderRadius: 12, marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: 'pointer', position: 'relative' }} onClick={() => inputRef.current?.click()}>
          {!preview && <div style={{ color: 'var(--muted)' }}>Click to select photo or video</div>}
          {preview?.isVideo && <video src={preview.url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} controls />}
          {preview && !preview.isVideo && <img src={preview.url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />}
        </div>

        <input ref={inputRef} type="file" accept="image/*,video/*" style={{ display: 'none' }} onChange={handleFile} />
        <button className="btn btn-ghost" style={{ width: '100%', marginBottom: 12 }} onClick={() => inputRef.current?.click()}>Choose File</button>
        <input className="search-input" style={{ width: '100%', background: 'var(--navy-3)', padding: 12, borderRadius: 8, marginBottom: 20, textAlign: 'center' }} placeholder="Add a caption..." maxLength={200} value={caption} onChange={e => setCaption(e.target.value)} />

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn" style={{ background: 'var(--cyan)', color: 'white', borderRadius: 8 }} disabled={!file || uploading} onClick={upload}>
            {uploading ? 'Uploading...' : 'Post Status'}
          </button>
        </div>
      </div>
    </div>
  );
}
