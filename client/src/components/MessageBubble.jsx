import React from 'react';

export default function MessageBubble({ msg, currentUser, isGroup, onContextMenu }) {
  const myId = currentUser?.id || currentUser?._id;
  const senderId = msg.sender?.id || msg.sender?._id;
  const isMe = senderId === myId;

  const fmtTime = (ts) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const statusIcon = () => {
    if (!isMe) return null;
    if (msg.status === 'read') return <svg width="16" height="10" viewBox="0 0 16 10" fill="none"><path d="M1 5L5 9L15 1" stroke="#00b4d8" strokeWidth="1.5" strokeLinecap="round"/><path d="M5 5L9 9L15 1" stroke="#00b4d8" strokeWidth="1.5" strokeLinecap="round"/></svg>;
    if (msg.status === 'delivered') return <svg width="16" height="10" viewBox="0 0 16 10" fill="none"><path d="M1 5L5 9L15 1" stroke="#8a9bb0" strokeWidth="1.5" strokeLinecap="round"/><path d="M5 5L9 9L15 1" stroke="#8a9bb0" strokeWidth="1.5" strokeLinecap="round"/></svg>;
    return <svg width="12" height="10" viewBox="0 0 12 10" fill="none"><path d="M1 5L5 9L11 1" stroke="#8a9bb0" strokeWidth="1.5" strokeLinecap="round"/></svg>;
  };

  const renderContent = () => {
    if (msg.isDeleted) return <span className="deleted-text">🗑 This message was deleted</span>;
    if (msg.type === 'image') return <img src={msg.fileUrl} alt="img" style={{ maxWidth: '100%', borderRadius: 8, maxHeight: 260, objectFit: 'cover', display: 'block', cursor: 'pointer' }} onClick={() => window.open(msg.fileUrl, '_blank')} />;
    if (msg.type === 'video') return <video src={msg.fileUrl} controls style={{ maxWidth: '100%', borderRadius: 8, maxHeight: 260 }} />;
    if (msg.type === 'audio' || msg.type === 'voice') return <audio src={msg.fileUrl} controls style={{ width: '100%', minWidth: 180 }} />;
    if (msg.type === 'file') {
      const name = msg.fileName || msg.fileUrl?.split('/').pop() || 'File';
      return <a href={msg.fileUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--cyan)', display: 'flex', alignItems: 'center', gap: 8 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
        {name}
      </a>;
    }
    return <span className="message-text">{msg.content}</span>;
  };

  return (
    <div className={`message-wrapper ${isMe ? 'sent' : 'received'}`}>
      <div
        className="message-bubble"
        onContextMenu={(e) => { e.preventDefault(); onContextMenu(e, msg); }}
        onLongPress={(e) => onContextMenu(e, msg)}
      >
        {isGroup && !isMe && <div className="sender-name">{msg.sender?.name}</div>}
        {renderContent()}
        {!msg.isDeleted && (
          <div className="message-meta">
            <span className="message-time">{fmtTime(msg.createdAt)}</span>
            {statusIcon()}
          </div>
        )}
      </div>
    </div>
  );
}
