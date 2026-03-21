import React from 'react';

export default function Avatar({ user, size = 'md', style = {} }) {
  const sizes = { sm: 32, md: 40, lg: 60, xl: 80 };
  const px = sizes[size] || 40;
  const fontSize = px * 0.37;
  const name = user?.name || '?';
  const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const bg = user?.avatarColor || '#00b4d8';

  return (
    <div
      className={`avatar ${size}`}
      style={{ background: bg, width: px, height: px, fontSize, ...style }}
    >
      {user?.avatarUrl
        ? <img src={user.avatarUrl} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
        : initials}
    </div>
  );
}
