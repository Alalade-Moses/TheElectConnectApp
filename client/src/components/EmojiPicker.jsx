import React, { useState } from 'react';

const EMOJIS_ALL = {
  '😀': ['😀','😃','😄','😁','😆','😅','🤣','😂','🙂','😊','😇','🥰','😍','😘','😏','😒','🙄','😬','😤','😠','😡','🤬'],
  '❤️': ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','💔','❣️','💕','💞','💓','💗','💖','💘','💝'],
  '👍': ['👍','👎','👊','✊','👏','🙌','🤝','🙏','✌️','🤞','🤟','👌','💪','🦾','🤙','👋'],
  '🐶': ['🐶','🐱','🐭','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐸','🦄','🦋','🐝'],
  '🍎': ['🍎','🍊','🍋','🍇','🍓','🍒','🍑','🥭','🍍','🥝','🍅','🍕','🍔','🍟','🌮','🍰','🎂','🧁','☕'],
  '⚽': ['⚽','🏀','🏈','⚾','🎾','🏐','🏉','🎱','🏓','🏸','⛳','🎯','🎳','🎮','🎲'],
};

export default function EmojiPicker({ onPick, onClose }) {
  const [activeCat, setActiveCat] = useState('😀');
  const [search, setSearch] = useState('');

  const displayEmojis = search
    ? Object.values(EMOJIS_ALL).flat().filter(e => e.includes(search))
    : EMOJIS_ALL[activeCat] || [];

  return (
    <div className="emoji-picker" onClick={e => e.stopPropagation()}>
      <div className="emoji-search">
        <input type="text" placeholder="Search emoji..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      {!search && (
        <div className="emoji-categories">
          {Object.keys(EMOJIS_ALL).map(cat => (
            <button key={cat} className={`emoji-cat-btn ${activeCat === cat ? 'active' : ''}`} onClick={() => setActiveCat(cat)}>{cat}</button>
          ))}
        </div>
      )}
      <div className="emoji-grid">
        {displayEmojis.map(e => (
          <div key={e} className="emoji-item" onClick={() => onPick(e)}>{e}</div>
        ))}
      </div>
    </div>
  );
}
