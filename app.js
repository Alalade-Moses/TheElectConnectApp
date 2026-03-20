// =============================================
// CHATAPP - MAIN APPLICATION LOGIC
// =============================================

'use strict';

// --- State ---
let currentChatId = null;
let isDark = true;
let messageIdCounter = 1000;
let typingTimer = null;
let isInfoPanelOpen = false;
let deferredInstallPrompt = null;
let isRecording = false;

// --- DOM Refs ---
const $app = () => document.getElementById('app');
const $sid = () => document.getElementById('sidebar');
const $chatList = () => document.getElementById('chatList');
const $statusList = () => document.getElementById('statusList');
const $callsList = () => document.getElementById('callsList');
const $chatWindow = () => document.getElementById('chatWindow');
const $welcomeScreen = () => document.getElementById('welcomeScreen');
const $messagesArea = () => document.getElementById('messagesArea');
const $messageInput = () => document.getElementById('messageInput');
const $sendBtn = () => document.getElementById('sendBtn');
const $micBtn = () => document.getElementById('micBtn');
const $chatHeaderName = () => document.getElementById('chatHeaderName');
const $chatHeaderStatus = () => document.getElementById('chatHeaderStatus');
const $chatHeaderAvatar = () => document.getElementById('chatHeaderAvatar');
const $typingIndicator = () => document.getElementById('typingIndicator');
const $emojiPicker = () => document.getElementById('emojiPicker');
const $contextMenu = () => document.getElementById('contextMenu');
const $infoPanel = () => document.getElementById('info-panel');
const $infoPanelContent = () => document.getElementById('infoPanelContent');
const $searchInput = () => document.getElementById('searchInput');
const $toastContainer = () => document.getElementById('toastContainer');

// =============================================
// UTILITIES
// =============================================

function formatTime(date) {
  if (!date) return '';
  const d = new Date(date);
  const now = new Date();
  const diff = now - d;
  const oneDay = 86400000;
  const oneWeek = 7 * oneDay;

  if (diff < oneDay && d.getDate() === now.getDate()) {
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  } else if (diff < 2 * oneDay) {
    return 'Yesterday';
  } else if (diff < oneWeek) {
    return d.toLocaleDateString('en-US', { weekday: 'short' });
  } else {
    return d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' });
  }
}

function formatMsgTime(date) {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatLastSeen(date) {
  if (!date) return '';
  const d = new Date(date);
  const now = new Date();
  const diff = now - d;
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(diff / 3600000);

  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  if (hrs < 24) return `today at ${formatMsgTime(d)}`;
  return `yesterday at ${formatMsgTime(d)}`;
}

function isSameDay(d1, d2) {
  const a = new Date(d1), b = new Date(d2);
  return a.getFullYear() === b.getFullYear() &&
         a.getMonth() === b.getMonth() &&
         a.getDate() === b.getDate();
}

function formatDateSep(date) {
  const d = new Date(date);
  const now = new Date();
  const diff = now - d;
  if (diff < 86400000 && d.getDate() === now.getDate()) return 'TODAY';
  if (diff < 2 * 86400000) return 'YESTERDAY';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();
}

function createAvatar(contact, sizeClass = '') {
  const div = document.createElement('div');
  div.className = `avatar ${sizeClass}`.trim();
  div.style.background = contact.color || '#667781';
  div.textContent = contact.initials || contact.name.slice(0, 2).toUpperCase();
  return div;
}

function getContact(id) {
  return CONTACTS.find(c => c.id === id) || CURRENT_USER;
}

function getStatusTick(status) {
  if (status === 'sent') {
    return `<span class="tick sent" title="Sent">
      <svg width="16" height="12" viewBox="0 0 16 12" fill="none">
        <path d="M1 6l3 3 5-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    </span>`;
  }
  if (status === 'delivered') {
    return `<span class="tick delivered" title="Delivered">
      <svg width="18" height="12" viewBox="0 0 18 12" fill="none">
        <path d="M1 6l3 3 5-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M6 6l3 3 5-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    </span>`;
  }
  if (status === 'read') {
    return `<span class="tick read" title="Read">
      <svg width="18" height="12" viewBox="0 0 18 12" fill="none">
        <path d="M1 6l3 3 5-8" stroke="#53bdeb" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M6 6l3 3 5-8" stroke="#53bdeb" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    </span>`;
  }
  return '';
}

function showToast(msg, duration = 3000) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  $toastContainer().appendChild(t);
  setTimeout(() => {
    t.classList.add('hide');
    setTimeout(() => t.remove(), 300);
  }, duration);
}

function closeAllDropdowns() {
  document.querySelectorAll('.dropdown-menu.open').forEach(m => m.classList.remove('open'));
}

function closeAllModals() {
  document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
}

// =============================================
// RENDER CHAT LIST
// =============================================

function renderChatList(filter = '') {
  const list = $chatList();
  const chats = buildChatList();
  const filtered = filter
    ? chats.filter(c => c.contact.name.toLowerCase().includes(filter.toLowerCase()))
    : chats;

  list.innerHTML = '';

  if (filtered.length === 0) {
    list.innerHTML = `<div style="padding:30px;text-align:center;color:var(--text-secondary);font-size:13px;">No chats found</div>`;
    return;
  }

  filtered.forEach(({ contact, lastMsg, unread }) => {
    const item = document.createElement('div');
    item.className = `chat-item${currentChatId === contact.id ? ' active' : ''}`;
    item.dataset.id = contact.id;

    const avatarWrap = document.createElement('div');
    avatarWrap.className = 'chat-item-avatar';
    const av = createAvatar(contact, 'md');
    avatarWrap.appendChild(av);
    if (contact.online && !contact.isGroup) {
      const dot = document.createElement('div');
      dot.className = 'online-dot';
      avatarWrap.appendChild(dot);
    }

    const info = document.createElement('div');
    info.className = 'chat-item-info';

    const top = document.createElement('div');
    top.className = 'chat-item-top';

    const name = document.createElement('span');
    name.className = 'chat-item-name';
    name.textContent = contact.name;

    const time = document.createElement('span');
    time.className = `chat-item-time${unread ? ' unread' : ''}`;
    time.textContent = lastMsg ? formatTime(lastMsg.time) : '';

    top.appendChild(name);
    top.appendChild(time);

    const bottom = document.createElement('div');
    bottom.className = 'chat-item-bottom';

    const preview = document.createElement('div');
    preview.className = 'chat-item-preview';

    let previewHTML = '';
    if (lastMsg) {
      if (lastMsg.from === 'me') {
        previewHTML += getStatusTick(lastMsg.status);
        previewHTML += `<span>${escapeHtml(lastMsg.text)}</span>`;
      } else {
        if (contact.isGroup) {
          const sender = getContact(lastMsg.from);
          previewHTML += `<span style="color:var(--primary);font-weight:500">${sender.name.split(' ')[0]}:</span>&nbsp;`;
        }
        previewHTML += `<span>${escapeHtml(lastMsg.text)}</span>`;
      }
    } else {
      previewHTML = `<span>Tap to start chatting</span>`;
    }
    preview.innerHTML = previewHTML;

    bottom.appendChild(preview);

    if (unread > 0) {
      const badge = document.createElement('div');
      badge.className = 'unread-badge';
      badge.textContent = unread > 99 ? '99+' : unread;
      bottom.appendChild(badge);
    }

    info.appendChild(top);
    info.appendChild(bottom);

    item.appendChild(avatarWrap);
    item.appendChild(info);

    item.addEventListener('click', () => openChat(contact.id));
    list.appendChild(item);
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// =============================================
// RENDER STATUS LIST
// =============================================

function renderStatusList() {
  const list = $statusList();
  list.innerHTML = '';

  // My status
  const myStatusDiv = document.createElement('div');
  myStatusDiv.className = 'status-my';
  const myAvatarWrap = document.createElement('div');
  myAvatarWrap.className = 'status-my-avatar';
  myAvatarWrap.appendChild(createAvatar(CURRENT_USER, 'md'));
  const addBtn = document.createElement('div');
  addBtn.className = 'status-add-btn';
  addBtn.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
  myAvatarWrap.appendChild(addBtn);
  const myInfo = document.createElement('div');
  myInfo.className = 'status-info';
  myInfo.innerHTML = `<h4>My Status</h4><p>${formatLastSeen(STATUSES[0].time)}</p>`;
  myStatusDiv.appendChild(myAvatarWrap);
  myStatusDiv.appendChild(myInfo);
  myStatusDiv.addEventListener('click', () => showToast('Status feature coming soon!'));
  list.appendChild(myStatusDiv);

  // Recent statuses
  const label = document.createElement('div');
  label.className = 'status-section-label';
  label.textContent = 'Recent updates';
  list.appendChild(label);

  STATUSES.slice(1).forEach(s => {
    const item = document.createElement('div');
    item.className = 'status-item';

    const ring = document.createElement('div');
    ring.className = `status-avatar-ring${s.viewed ? ' viewed' : ''}`;
    ring.appendChild(createAvatar(s.user, ''));

    const info = document.createElement('div');
    info.className = 'status-info';
    info.innerHTML = `<h4>${s.user.name}</h4><p>${formatLastSeen(s.time)}</p>`;

    item.appendChild(ring);
    item.appendChild(info);
    item.addEventListener('click', () => {
      s.viewed = true;
      ring.classList.add('viewed');
      showToast(`${s.user.name}: "${s.text}"`);
    });
    list.appendChild(item);
  });
}

// =============================================
// OPEN CHAT
// =============================================

function openChat(contactId) {
  currentChatId = contactId;
  const contact = getContact(contactId);

  // Mobile: hide sidebar
  if (window.innerWidth <= 768) {
    $sid().classList.add('hidden');
  }

  // Update header
  $chatHeaderAvatar().innerHTML = '';
  const av = createAvatar(contact, 'md');
  $chatHeaderAvatar().appendChild(av);
  if (contact.online && !contact.isGroup) {
    const dot = document.createElement('div');
    dot.className = 'online-dot';
    $chatHeaderAvatar().appendChild(dot);
  }

  $chatHeaderName().textContent = contact.name;
  if (contact.online && !contact.isGroup) {
    $chatHeaderStatus().textContent = 'online';
    $chatHeaderStatus().className = 'chat-header-status online';
  } else if (contact.isGroup) {
    $chatHeaderStatus().textContent = contact.status || `Group`;
    $chatHeaderStatus().className = 'chat-header-status';
  } else if (contact.lastSeen) {
    $chatHeaderStatus().textContent = `last seen ${formatLastSeen(contact.lastSeen)}`;
    $chatHeaderStatus().className = 'chat-header-status';
  } else {
    $chatHeaderStatus().textContent = contact.status || 'Available';
    $chatHeaderStatus().className = 'chat-header-status';
  }

  // Show chat window
  $welcomeScreen().classList.add('hidden');
  $chatWindow().classList.remove('hidden');
  $chatWindow().style.display = 'flex';

  // Update active state in list
  document.querySelectorAll('.chat-item').forEach(el => {
    el.classList.toggle('active', el.dataset.id === contactId);
  });

  // Render messages
  renderMessages(contactId);

  // Scroll to bottom
  setTimeout(() => scrollBottom(), 50);

  // Focus input
  $messageInput().focus();

  // Simulate typing after a short delay for online contacts
  if (contact.online && !contact.isGroup && Math.random() > 0.4) {
    setTimeout(() => showTyping(), 2000 + Math.random() * 2000);
  }
}

// =============================================
// RENDER MESSAGES
// =============================================

function renderMessages(contactId) {
  const area = $messagesArea();
  area.innerHTML = '';
  const msgs = MESSAGES[contactId] || [];

  if (msgs.length === 0) {
    area.innerHTML = `<div style="display:flex;justify-content:center;margin:20px 0;">
      <div style="background:#e1f2fb;color:#4a90d9;padding:6px 14px;border-radius:8px;font-size:12px;font-weight:500;box-shadow:var(--shadow-sm);">
        No messages yet. Say hello! 👋
      </div>
    </div>`;
    return;
  }

  let lastDate = null;
  const contact = getContact(contactId);

  msgs.forEach((msg, i) => {
    const msgDate = new Date(msg.time);

    // Date separator
    if (!lastDate || !isSameDay(lastDate, msgDate)) {
      const sep = document.createElement('div');
      sep.className = 'date-separator';
      sep.innerHTML = `<span>${formatDateSep(msgDate)}</span>`;
      area.appendChild(sep);
      lastDate = msgDate;
    }

    const isMe = msg.from === 'me';
    const wrapper = document.createElement('div');
    wrapper.className = `message-wrapper ${isMe ? 'sent' : 'received'}`;
    wrapper.dataset.msgId = msg.id;

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';

    // Group sender
    if (!isMe && contact.isGroup) {
      const sender = getContact(msg.from);
      const senderName = document.createElement('div');
      senderName.className = 'sender-name';
      senderName.style.color = sender.color || '#00a884';
      senderName.textContent = sender.name.split(' ')[0];
      bubble.appendChild(senderName);
    }

    // Message text
    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    textDiv.innerHTML = formatMessageText(msg.text);
    bubble.appendChild(textDiv);

    // Meta (time + ticks)
    const meta = document.createElement('div');
    meta.className = 'message-meta';
    const timeSpan = document.createElement('span');
    timeSpan.className = 'message-time';
    timeSpan.textContent = formatMsgTime(msg.time);
    meta.appendChild(timeSpan);
    if (isMe) {
      meta.innerHTML += getStatusTick(msg.status);
    }
    bubble.appendChild(meta);

    wrapper.appendChild(bubble);

    // Context menu on right click / long press
    wrapper.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showContextMenu(e.clientX, e.clientY, msg, contactId);
    });

    area.appendChild(wrapper);
  });
}

function formatMessageText(text) {
  // Bold: *text*
  text = escapeHtml(text);
  text = text.replace(/\*([^*]+)\*/g, '<strong>$1</strong>');
  // Italic: _text_
  text = text.replace(/_([^_]+)_/g, '<em>$1</em>');
  // Strikethrough: ~text~
  text = text.replace(/~([^~]+)~/g, '<del>$1</del>');
  // URLs
  text = text.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:var(--text-link)" target="_blank" rel="noopener">$1</a>');
  return text;
}

function scrollBottom(smooth = false) {
  const area = $messagesArea();
  area.scrollTo({ top: area.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
}

// =============================================
// SEND MESSAGE
// =============================================

function sendMessage() {
  const input = $messageInput();
  const text = input.value.trim();
  if (!text || !currentChatId) return;

  const msg = {
    id: `msg_${++messageIdCounter}`,
    from: 'me',
    text,
    time: new Date(),
    status: 'sent'
  };

  if (!MESSAGES[currentChatId]) MESSAGES[currentChatId] = [];
  MESSAGES[currentChatId].push(msg);

  input.value = '';
  input.style.height = 'auto';
  toggleSendMic();
  $emojiPicker().classList.remove('open');

  // Add message to DOM
  renderMessages(currentChatId);
  scrollBottom(true);
  renderChatList($searchInput().value);

  // Simulate message status update
  setTimeout(() => {
    msg.status = 'delivered';
    renderMessages(currentChatId);
    renderChatList();
  }, 1000 + Math.random() * 500);

  // Simulate reply for online contacts
  const contact = getContact(currentChatId);
  if (contact.online && !contact.isGroup) {
    setTimeout(() => {
      showTyping();
      setTimeout(() => {
        hideTyping();
        sendAutoReply(currentChatId, contact);
      }, 2000 + Math.random() * 2000);
    }, 500);
  }

  // Mark as read
  setTimeout(() => {
    msg.status = 'read';
    updateChatListItem();
  }, 3500 + Math.random() * 1000);
}

function sendAutoReply(contactId, contact) {
  if (currentChatId !== contactId) return;
  const replies = [
    'That\'s great! 😊',
    'I see, thanks for letting me know!',
    'Sounds good! 👍',
    'Interesting! Tell me more.',
    'Haha yeah! 😄',
    'Sure thing!',
    'Got it!',
    'Awesome 🔥',
    'I\'ll check that out!',
    'Thanks! 🙏'
  ];
  const text = replies[Math.floor(Math.random() * replies.length)];
  const msg = {
    id: `msg_${++messageIdCounter}`,
    from: contactId,
    text,
    time: new Date(),
    status: 'read'
  };
  MESSAGES[contactId].push(msg);
  renderMessages(contactId);
  scrollBottom(true);
  renderChatList();
}

function updateChatListItem() {
  renderMessages(currentChatId);
  renderChatList($searchInput().value);
}

// =============================================
// TYPING INDICATOR
// =============================================

function showTyping() {
  $typingIndicator().classList.add('visible');
  const contact = currentChatId ? getContact(currentChatId) : null;
  if (contact) {
    $chatHeaderStatus().textContent = 'typing...';
    $chatHeaderStatus().className = 'chat-header-status online';
  }
  scrollBottom(true);
}

function hideTyping() {
  $typingIndicator().classList.remove('visible');
  if (currentChatId) {
    const contact = getContact(currentChatId);
    if (contact.online && !contact.isGroup) {
      $chatHeaderStatus().textContent = 'online';
    } else if (contact.lastSeen) {
      $chatHeaderStatus().textContent = `last seen ${formatLastSeen(contact.lastSeen)}`;
    } else {
      $chatHeaderStatus().textContent = contact.status || '';
    }
  }
}

// =============================================
// EMOJI PICKER
// =============================================

const EMOJI_DATA = {
  '😀': ['😀','😃','😄','😁','😆','😅','🤣','😂','🙂','😊','😇','🥰','😍','🤩','😘','😗','☺️','😚','😙','🥲','😏','😒','🙄','😬','🤥'],
  '❤️': ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖','💘','💝','💟'],
  '👍': ['👍','👎','👊','✊','🤛','🤜','👏','🙌','👐','🤲','🤝','🙏','✌️','🤞','🤟','🤘','👌','🤌','🤏','👈','👉','👆','👇','☝️','👋','🤚','✋','🖐️','🖖','💪','🦾'],
  '🐶': ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🦄','🐔','🐧','🐦','🦆','🦅','🦉','🦇','🐺','🐗','🐴','🦋','🐛','🐝','🐞'],
  '🍎': ['🍎','🍊','🍋','🍇','🍓','🍒','🍑','🥭','🍍','🥥','🥝','🍅','🍆','🥑','🥦','🥕','🌽','🌶️','🥒','🧄','🧅','🥔','🍞','🥐','🥖','🧇','🥞','🧈','🍳','🥚','🧀','🍗'],
  '⚽': ['⚽','🏀','🏈','⚾','🥎','🎾','🏐','🏉','🥏','🎱','🪀','🏓','🏸','🏒','🥍','🏏','🥅','⛳','🪁','🎯','🎳','🎿','🛷','🥌','🎣','🤿','🏋️','🤸','🏊'],
  '🚗': ['🚗','🚕','🚙','🚌','🚎','🏎️','🚓','🚑','🚒','🚐','🛻','🚚','🚛','🚜','✈️','🚀','🛸','🚁','🚂','🚢','⛵','🛥️','🏍️','🚲','🛴','🛵','🚏'],
  '💡': ['💡','🔦','🕯️','🪔','📱','💻','🖥️','🖨️','⌨️','🖱️','📷','📸','📹','🎥','📞','☎️','📠','📺','📻','🎙️','🎚️','🎛️','🧭','⏱️','⏰','📡','🔋','💾','💿','📀']
};

const EMOJI_CAT_ICONS = { '😀': '😀', '❤️': '❤️', '👍': '👍', '🐶': '🐶', '🍎': '🍎', '⚽': '⚽', '🚗': '🚗', '💡': '💡' };

let currentEmojiCat = '😀';

function initEmojiPicker() {
  const cats = document.getElementById('emojiCategories');
  const grid = document.getElementById('emojiGrid');

  cats.innerHTML = '';
  Object.keys(EMOJI_DATA).forEach(cat => {
    const btn = document.createElement('button');
    btn.className = `emoji-cat-btn${cat === currentEmojiCat ? ' active' : ''}`;
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      currentEmojiCat = cat;
      cats.querySelectorAll('.emoji-cat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderEmojiGrid(EMOJI_DATA[cat]);
    });
    cats.appendChild(btn);
  });

  renderEmojiGrid(EMOJI_DATA[currentEmojiCat]);

  document.getElementById('emojiSearch').addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    if (!q) {
      renderEmojiGrid(EMOJI_DATA[currentEmojiCat]);
      return;
    }
    const allEmojis = Object.values(EMOJI_DATA).flat();
    renderEmojiGrid(allEmojis.filter(em => em.includes(q)).slice(0, 48));
  });
}

function renderEmojiGrid(emojis) {
  const grid = document.getElementById('emojiGrid');
  grid.innerHTML = '';
  emojis.forEach(em => {
    const item = document.createElement('div');
    item.className = 'emoji-item';
    item.textContent = em;
    item.addEventListener('click', () => {
      insertAtCursor($messageInput(), em);
      toggleSendMic();
    });
    grid.appendChild(item);
  });
}

function insertAtCursor(input, text) {
  const start = input.selectionStart;
  const end = input.selectionEnd;
  const val = input.value;
  input.value = val.slice(0, start) + text + val.slice(end);
  input.selectionStart = input.selectionEnd = start + text.length;
  input.focus();
  autoResizeTextarea(input);
}

// =============================================
// CONTEXT MENU
// =============================================

let contextTarget = null;

function showContextMenu(x, y, msg, contactId) {
  contextTarget = { msg, contactId };
  const menu = $contextMenu();
  menu.style.left = `${Math.min(x, window.innerWidth - 180)}px`;
  menu.style.top = `${Math.min(y, window.innerHeight - 180)}px`;
  menu.classList.add('open');
}

function hideContextMenu() {
  $contextMenu().classList.remove('open');
  contextTarget = null;
}

document.addEventListener('click', (e) => {
  if (!$contextMenu().contains(e.target)) hideContextMenu();
  if (!e.target.closest('.dropdown')) closeAllDropdowns();
  if (!e.target.closest('#emojiBtn') && !e.target.closest('#emojiPicker')) {
    $emojiPicker().classList.remove('open');
  }
});

$contextMenu().addEventListener('click', (e) => {
  const action = e.target.closest('.context-menu-item')?.dataset.action;
  if (!action || !contextTarget) { hideContextMenu(); return; }
  const { msg, contactId } = contextTarget;
  switch (action) {
    case 'copy':
      navigator.clipboard.writeText(msg.text).then(() => showToast('Message copied'));
      break;
    case 'reply':
      $messageInput().value = `> ${msg.text}\n`;
      $messageInput().focus();
      toggleSendMic();
      break;
    case 'delete':
      const msgs = MESSAGES[contactId];
      const idx = msgs.findIndex(m => m.id === msg.id);
      if (idx !== -1) {
        msgs.splice(idx, 1);
        renderMessages(contactId);
        renderChatList();
        showToast('Message deleted');
      }
      break;
    case 'forward':
      showToast('Forward feature coming soon!');
      break;
  }
  hideContextMenu();
});

// =============================================
// INFO PANEL
// =============================================

function openInfoPanel() {
  if (!currentChatId) return;
  const contact = getContact(currentChatId);
  isInfoPanelOpen = true;
  $infoPanel().classList.add('open');

  const content = $infoPanelContent();
  content.innerHTML = '';

  // Avatar section
  const avatarSection = document.createElement('div');
  avatarSection.className = 'info-avatar-section';
  const av = createAvatar(contact, 'xl');
  avatarSection.appendChild(av);
  const h2 = document.createElement('h2');
  h2.textContent = contact.name;
  avatarSection.appendChild(h2);
  if (contact.online && !contact.isGroup) {
    const os = document.createElement('div');
    os.className = 'online-status';
    os.textContent = 'online';
    avatarSection.appendChild(os);
  } else if (contact.lastSeen) {
    const os = document.createElement('div');
    os.className = 'offline-status';
    os.textContent = `last seen ${formatLastSeen(contact.lastSeen)}`;
    avatarSection.appendChild(os);
  }
  content.appendChild(avatarSection);

  // Status section
  const statusSection = document.createElement('div');
  statusSection.className = 'info-section';
  statusSection.innerHTML = `<h3>${contact.isGroup ? 'Description' : 'About'}</h3>
    <div class="info-text">${escapeHtml(contact.status || 'Hey there! I am using ChatApp.')}</div>`;
  content.appendChild(statusSection);

  // Phone section
  if (!contact.isGroup) {
    const phoneSection = document.createElement('div');
    phoneSection.className = 'info-section';
    phoneSection.innerHTML = `<h3>Phone</h3>
      <div class="info-text">${escapeHtml(contact.phone || 'N/A')}</div>`;
    content.appendChild(phoneSection);
  }

  // Members for groups
  if (contact.isGroup) {
    const membersSection = document.createElement('div');
    membersSection.className = 'info-section';
    membersSection.innerHTML = `<h3>${contact.members?.length || 0} Members</h3>`;
    const membersList = document.createElement('div');
    contact.members?.forEach(mid => {
      const m = mid === 'me' ? CURRENT_USER : getContact(mid);
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:12px;padding:8px 0;';
      const av2 = createAvatar(m, '');
      av2.style.width = '36px';
      av2.style.height = '36px';
      av2.style.fontSize = '12px';
      row.appendChild(av2);
      const info = document.createElement('div');
      info.innerHTML = `<div style="font-size:14px;font-weight:500;">${escapeHtml(m.name)}</div>
        <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(m.status || '')}</div>`;
      row.appendChild(info);
      membersList.appendChild(row);
    });
    membersSection.appendChild(membersList);
    content.appendChild(membersSection);
  }

  // Actions
  const actionsSection = document.createElement('div');
  actionsSection.className = 'info-section';
  actionsSection.style.display = 'flex';
  actionsSection.style.flexDirection = 'column';
  actionsSection.style.gap = '4px';

  const actions = [
    { icon: '🔇', label: 'Mute notifications' },
    { icon: '🚫', label: 'Block contact', danger: true },
    { icon: '🗑️', label: 'Clear chat', danger: true }
  ];

  actions.forEach(a => {
    const btn = document.createElement('div');
    btn.className = 'dropdown-item' + (a.danger ? ' danger' : '');
    btn.style.borderRadius = '8px';
    btn.innerHTML = `<span>${a.icon}</span> ${a.label}`;
    btn.addEventListener('click', () => showToast(`${a.label} coming soon!`));
    actionsSection.appendChild(btn);
  });
  content.appendChild(actionsSection);
}

function closeInfoPanel() {
  isInfoPanelOpen = false;
  $infoPanel().classList.remove('open');
}

// =============================================
// TABS
// =============================================

function switchTab(tab) {
  ['chats', 'status', 'calls'].forEach(t => {
    document.getElementById(`${t}Tab`).classList.toggle('active', t === tab);
    const panels = { chats: 'chatList', status: 'statusList', calls: 'callsList' };
    const el = document.getElementById(panels[t]);
    if (t === tab) {
      el.style.display = 'flex';
      el.style.flexDirection = 'column';
      el.style.flex = '1';
      el.classList.remove('hidden');
    } else {
      el.style.display = 'none';
      el.classList.add('hidden');
    }
  });
  if (tab === 'status') renderStatusList();
}

// =============================================
// AUTOSIZE TEXTAREA
// =============================================

function autoResizeTextarea(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 130) + 'px';
}

function toggleSendMic() {
  const hasTxt = $messageInput().value.trim().length > 0;
  $sendBtn().classList.toggle('hidden', !hasTxt);
  $micBtn().classList.toggle('hidden', hasTxt);
}

// =============================================
// PWA - SERVICE WORKER & INSTALL
// =============================================

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      console.log('[SW] Registered:', reg.scope);
    }).catch(err => {
      // Try relative path for local file serving
      navigator.serviceWorker.register('./sw.js').then(reg => {
        console.log('[SW] Registered (relative):', reg.scope);
      }).catch(e => console.log('[SW] Registration failed:', e));
    });
  });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  document.getElementById('installBanner').classList.add('visible');
});

window.addEventListener('appinstalled', () => {
  document.getElementById('installBanner').classList.remove('visible');
  showToast('ChatApp installed successfully! 🎉');
  deferredInstallPrompt = null;
});

document.getElementById('installBtn').addEventListener('click', async () => {
  if (!deferredInstallPrompt) {
    showToast('Use your browser menu to install: ⋮ → Add to Home Screen');
    return;
  }
  deferredInstallPrompt.prompt();
  const { outcome } = await deferredInstallPrompt.userChoice;
  if (outcome === 'accepted') showToast('Installing ChatApp...');
  deferredInstallPrompt = null;
  document.getElementById('installBanner').classList.remove('visible');
});

document.getElementById('installDismiss').addEventListener('click', () => {
  document.getElementById('installBanner').classList.remove('visible');
});

// =============================================
// NEW CHAT / CONTACT PICKER
// =============================================

function initContactPicker() {
  const searchEl = document.getElementById('newChatSearch');
  const listEl = document.getElementById('contactPickerList');

  function renderPicker(filter = '') {
    const contacts = CONTACTS.filter(c =>
      !filter || c.name.toLowerCase().includes(filter.toLowerCase())
    );
    listEl.innerHTML = '';
    contacts.forEach(c => {
      const item = document.createElement('div');
      item.className = 'chat-item';
      item.style.borderBottom = '1px solid var(--border)';
      const av = createAvatar(c, '');
      item.appendChild(av);
      const info = document.createElement('div');
      info.style.marginLeft = '12px';
      info.innerHTML = `<div style="font-weight:500;">${escapeHtml(c.name)}</div>
        <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(c.status || '')}</div>`;
      item.appendChild(info);
      item.addEventListener('click', () => {
        closeAllModals();
        openChat(c.id);
      });
      listEl.appendChild(item);
    });
  }

  searchEl.addEventListener('input', (e) => renderPicker(e.target.value));
  document.getElementById('newChatModal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('newChatModal')) closeAllModals();
  });
  document.getElementById('newChatCancel').addEventListener('click', closeAllModals);

  document.getElementById('newChatBtn').addEventListener('click', () => {
    document.getElementById('newChatModal').classList.add('open');
    renderPicker();
    searchEl.value = '';
    searchEl.focus();
  });
}

// =============================================
// CALL MODAL
// =============================================

function showCallModal(type) {
  if (!currentChatId) return;
  const contact = getContact(currentChatId);
  const modal = document.getElementById('callModal');
  const callAvatarEl = document.getElementById('callAvatar');
  callAvatarEl.innerHTML = '';
  callAvatarEl.appendChild(createAvatar(contact, 'lg'));
  document.getElementById('callName').textContent = contact.name;
  document.getElementById('callStatus').textContent = type === 'video' ? '📹 Video calling...' : '📞 Calling...';
  modal.classList.add('open');

  // Auto dismiss after 5s
  setTimeout(() => {
    if (modal.classList.contains('open')) {
      modal.classList.remove('open');
      showToast(`${contact.name} is not available right now`);
    }
  }, 5000);
}

document.getElementById('callEndBtn').addEventListener('click', () => {
  document.getElementById('callModal').classList.remove('open');
  showToast('Call ended');
});

document.getElementById('callMuteBtn').addEventListener('click', () => {
  showToast('Microphone muted');
});

// =============================================
// EVENT LISTENERS - Main UI
// =============================================

// Search
$searchInput().addEventListener('input', (e) => {
  renderChatList(e.target.value);
});

// Message input
$messageInput().addEventListener('input', (e) => {
  autoResizeTextarea(e.target);
  toggleSendMic();
});

$messageInput().addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Send button
$sendBtn().addEventListener('click', sendMessage);

// Mic button
$micBtn().addEventListener('click', () => {
  showToast('Voice messages coming soon! 🎤');
});

// Emoji
document.getElementById('emojiBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  $emojiPicker().classList.toggle('open');
});

// Attach
document.getElementById('attachBtn').addEventListener('click', () => {
  showToast('File sharing coming soon! 📎');
});

// Chat header click → info panel
document.getElementById('chatHeaderInfo').addEventListener('click', openInfoPanel);
document.getElementById('chatHeaderAvatar').addEventListener('click', openInfoPanel);

// Back button (mobile)
document.getElementById('backBtn').addEventListener('click', () => {
  $sid().classList.remove('hidden');
  $chatWindow().classList.add('hidden');
  $welcomeScreen().classList.remove('hidden');
  currentChatId = null;
});

// Close info panel
document.getElementById('closeInfoBtn').addEventListener('click', closeInfoPanel);

// Video call
document.getElementById('videoCallBtn').addEventListener('click', () => showCallModal('video'));

// Voice call
document.getElementById('voiceCallBtn').addEventListener('click', () => showCallModal('voice'));

// Search in chat
document.getElementById('searchChatBtn').addEventListener('click', () => {
  showToast('In-chat search coming soon! 🔍');
});

// Tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Status tab button (left side icon)
document.getElementById('statusTabBtn').addEventListener('click', () => {
  switchTab('status');
});

// Main menu
document.getElementById('menuBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  document.getElementById('mainMenu').classList.toggle('open');
});

document.getElementById('toggleDarkBtn').addEventListener('click', () => {
  isDark = !isDark;
  $app().classList.toggle('dark', isDark);
  document.getElementById('themeLabel').textContent = isDark ? 'Light Mode' : 'Dark Mode';
  closeAllDropdowns();
  showToast(isDark ? 'Dark mode on 🌙' : 'Light mode on ☀️');
});

document.getElementById('notifBtn').addEventListener('click', () => {
  closeAllDropdowns();
  if (Notification.permission === 'default') {
    Notification.requestPermission().then(perm => {
      showToast(perm === 'granted' ? 'Notifications enabled! 🔔' : 'Notifications blocked');
    });
  } else if (Notification.permission === 'granted') {
    showToast('Notifications are already enabled 🔔');
  } else {
    showToast('Notifications are blocked. Enable in browser settings.');
  }
});

document.getElementById('settingsBtn').addEventListener('click', () => {
  closeAllDropdowns();
  showToast('Settings coming soon! ⚙️');
});

document.getElementById('newGroupBtn').addEventListener('click', () => {
  closeAllDropdowns();
  showToast('Create Group coming soon! 👥');
});

// Profile avatar
document.getElementById('myAvatarBtn').addEventListener('click', () => {
  showToast('Profile settings coming soon!');
});

// Chat menu
document.getElementById('chatMenuBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  document.getElementById('chatMenu').classList.toggle('open');
});

document.getElementById('viewContactBtn').addEventListener('click', () => {
  closeAllDropdowns();
  openInfoPanel();
});

document.getElementById('clearChatBtn').addEventListener('click', () => {
  closeAllDropdowns();
  if (!currentChatId) return;
  MESSAGES[currentChatId] = [];
  renderMessages(currentChatId);
  renderChatList();
  showToast('Chat cleared');
});

document.getElementById('muteBtn').addEventListener('click', () => {
  closeAllDropdowns();
  showToast('Notifications muted for this chat 🔇');
});

document.getElementById('blockBtn').addEventListener('click', () => {
  closeAllDropdowns();
  showToast('Contact blocked');
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeAllDropdowns();
    closeAllModals();
    hideContextMenu();
    $emojiPicker().classList.remove('open');
    if (isInfoPanelOpen) closeInfoPanel();
  }
});

// Responsive: show back button on mobile
function checkMobile() {
  const isMobile = window.innerWidth <= 768;
  document.getElementById('backBtn').style.display = isMobile && currentChatId ? 'flex' : 'none';
}

window.addEventListener('resize', checkMobile);

// My avatar style
(function() {
  const av = document.getElementById('myAvatar');
  av.style.background = CURRENT_USER.color;
})();

// =============================================
// INIT
// =============================================

function init() {
  // Default dark mode
  $app().classList.add('dark');

  renderChatList();
  initEmojiPicker();
  initContactPicker();
  checkMobile();

  // Open first chat by default on desktop
  if (window.innerWidth > 768) {
    const firstChat = buildChatList()[0];
    if (firstChat) {
      setTimeout(() => openChat(firstChat.contact.id), 100);
    }
  }

  console.log('%cChatApp PWA Loaded ✅', 'color:#00a884;font-weight:bold;font-size:16px;');
}

init();
