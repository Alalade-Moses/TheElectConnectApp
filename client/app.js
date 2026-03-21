// ─── TheElect Connect – Main App ─────────────────────────────────────────────
'use strict';

// Suppress console logs in production
if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
  console.log = () => {};
  console.info = () => {};
  console.warn = () => {};
  console.error = () => {};
}

// ── Auth Guard ────────────────────────────────────────────────────────────────
if (!Auth.isLoggedIn()) { Auth.redirectToAuth(); }

// ── State ─────────────────────────────────────────────────────────────────────
let currentUser    = Auth.getUser();
let chats          = [];
let currentChatId  = null;
let currentChat    = null;
let messages       = {};
let typingTimers   = {};
let searchTimeout  = null;
let userSearchTimeout = null;
let isInfoOpen     = false;
let deferredInstall = null;

// ── App Badging & Sounds ─────────────────────────────────────────────────────
const playSound = (type) => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    
    if (type === 'send') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.1);
    } else if (type === 'receive') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(500, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.2);
    }
  } catch(e) {}
};

const updateAppBadge = () => {
  try {
    const totalUnread = chats.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    if ('setAppBadge' in navigator) {
      if (totalUnread > 0) navigator.setAppBadge(totalUnread).catch(()=>{});
      else navigator.clearAppBadge().catch(()=>{});
    }
  } catch(e) { console.error(e); }
};

// ── Toast ─────────────────────────────────────────────────────────────────────
function showToast(msg, dur = 3500) {
  const c = document.getElementById('toastContainer');
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => { t.style.animation = 'toastOut .3s ease forwards'; setTimeout(() => t.remove(), 300); }, dur);
}

// ── Utilities ─────────────────────────────────────────────────────────────────
function esc(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function fmtTime(d) {
  const date = new Date(d);
  const now  = new Date();
  const diff = now - date;
  if (diff < 86400000 && date.getDate() === now.getDate())
    return date.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:false});
  if (diff < 172800000) return 'Yesterday';
  if (diff < 604800000) return date.toLocaleDateString('en-US',{weekday:'short'});
  return date.toLocaleDateString('en-US',{month:'numeric',day:'numeric',year:'2-digit'});
}

function fmtMsgTime(d) {
  return new Date(d).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:false});
}

function fmtDateSep(d) {
  const date = new Date(d), now = new Date(), diff = now - date;
  if (diff < 86400000 && date.getDate() === now.getDate()) return 'TODAY';
  if (diff < 172800000) return 'YESTERDAY';
  return date.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}).toUpperCase();
}

function sameDay(a,b){ const x=new Date(a),y=new Date(b); return x.getFullYear()===y.getFullYear()&&x.getMonth()===y.getMonth()&&x.getDate()===y.getDate(); }

function createAvatar(user, size='') {
  const d = document.createElement('div');
  d.className = `avatar ${size}`.trim();
  d.style.background = user.avatarColor || user.color || '#00b4d8';
  if (user.avatar) {
    const img = document.createElement('img');
    img.src = user.avatar; img.alt = user.name;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%;';
    d.appendChild(img);
  } else {
    d.textContent = (user.name||'?').slice(0,2).toUpperCase();
  }
  return d;
}

function getChatContact(chat) {
  if (!chat) return null;
  if (chat.isGroup) return { name: chat.name, avatarColor: chat.avatarColor, isGroup: true, online: false };
  const cid = currentUser?._id || currentUser?.id;
  return chat.participants?.find(p => (p._id || p.id) !== cid) || chat.participants?.[0];
}

function readStatus(msg) {
  if (!msg || msg.sender?.id !== currentUser?.id) return '';
  const status = msg.status || 'sent';
  if (status === 'read') return `<span class="tick read" title="Read"><svg width="18" height="11" viewBox="0 0 18 11"><path d="M1 5l3 3 5-7" stroke="#00b4d8" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M6 5l3 3 5-7" stroke="#00b4d8" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg></span>`;
  if (status === 'delivered') return `<span class="tick" title="Delivered"><svg width="18" height="11" viewBox="0 0 18 11"><path d="M1 5l3 3 5-7" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M6 5l3 3 5-7" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg></span>`;
  return `<span class="tick" title="Sent"><svg width="12" height="11" viewBox="0 0 12 11"><path d="M1 5l3 3 5-7" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg></span>`;
}

function closeAllDropdowns() { document.querySelectorAll('.dropdown-menu.open').forEach(m=>m.classList.remove('open')); }
function closeAllModals()    { document.querySelectorAll('.modal-overlay.open').forEach(m=>m.classList.remove('open')); }

// ── Init avatar/name ──────────────────────────────────────────────────────────
function initUserUI() {
  const av = document.getElementById('myAvatar');
  av.textContent  = (currentUser?.name||'?').slice(0,2).toUpperCase();
  av.style.background = currentUser?.avatarColor || '#00b4d8';
  if (currentUser?.avatar) {
    const img = document.createElement('img');
    img.src = currentUser.avatar; img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%;';
    av.innerHTML=''; av.appendChild(img);
  }
}

// ── Load Chats ────────────────────────────────────────────────────────────────
async function loadChats() {
  try {
    const res  = await API.getChats();
    const data = await res.json();
    if (data.success) {
      chats = data.chats;
      renderChatList();
    }
  } catch(e) { showToast('Failed to load chats'); }
}

// ── Render Chat List ──────────────────────────────────────────────────────────
function renderChatList(filter='') {
  const list = document.getElementById('chatList');
  let filtered = filter ? chats.filter(c=>getChatContact(c)?.name?.toLowerCase().includes(filter.toLowerCase())) : chats;

  if (chats.length === 0) {
    list.innerHTML = `<div style="padding:40px 20px;text-align:center;color:var(--muted);display:flex;flex-direction:column;align-items:center;">
      <div style="width:64px;height:64px;border-radius:50%;background:rgba(0,180,216,0.1);color:var(--cyan);display:flex;align-items:center;justify-content:center;margin-bottom:16px;">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
      </div>
      <p style="font-size:16px;font-weight:600;color:var(--white);margin-bottom:8px;">No chats yet</p>
      <p style="font-size:13px;line-height:1.5;margin-bottom:20px;">Start a new conversation with your contacts.</p>
      <button class="btn btn-install" onclick="document.getElementById('newChatBtn').click()" style="background:var(--cyan);color:white;border-radius:24px;padding:10px 24px;">Start Messaging</button>
    </div>`;
    return;
  }

  if (!filtered.length) {
    list.innerHTML = `<div style="padding:30px;text-align:center;color:var(--muted)"><p>No chats found matching your search.</p></div>`;
    return;
  }

  list.innerHTML = '';
  filtered.forEach(chat => {
    const contact  = getChatContact(chat);
    const lastMsg  = chat.lastMessage;
    const isActive = chat._id === currentChatId;
    const myMsg    = lastMsg?.sender?.id === currentUser?.id || lastMsg?.sender === currentUser?.id;

    const item = document.createElement('div');
    item.className = `chat-item${isActive?' active':''}`;
    item.dataset.id = chat._id;

    const avatarWrap = document.createElement('div');
    avatarWrap.className = 'chat-item-avatar';
    avatarWrap.appendChild(createAvatar(contact, 'md'));
    if (contact?.online && !chat.isGroup) {
      const dot = document.createElement('div'); dot.className='online-dot'; avatarWrap.appendChild(dot);
    }

    const unreadCount = chat.unreadCount || 0;
    const unreadBadge = unreadCount > 0 ? `<div style="background:var(--primary);color:var(--bg);font-size:11px;font-weight:700;padding:2px 6px;border-radius:10px;margin-left:8px;">${unreadCount}</div>` : '';

    const preview = lastMsg ? esc(lastMsg.content||'').slice(0,60) : 'Tap to start chatting';
    item.innerHTML = `
      <div class="chat-item-info">
        <div class="chat-item-top">
          <span class="chat-item-name">${esc(contact?.name||'Chat')}</span>
          <div style="display:flex;align-items:center;">
             <span class="chat-item-time">${lastMsg?fmtTime(lastMsg.createdAt||lastMsg.time):''}</span>
             ${unreadBadge}
          </div>
        </div>
        <div class="chat-item-bottom">
          <div class="chat-item-preview">${myMsg?readStatus(lastMsg):''}${preview}</div>
        </div>
      </div>`;
    item.prepend(avatarWrap);
    item.addEventListener('click', ()=>openChat(chat._id));
    list.appendChild(item);
  });
}

// ── Render Status List ────────────────────────────────────────────────────────
function renderStatusList() {
  if (window.StatusManager) {
    window.StatusManager.renderList();
  }
}

// ── Open Chat ─────────────────────────────────────────────────────────────────
async function openChat(chatId) {
  try {
    currentChatId = chatId;
    currentChat   = chats.find(c=>c._id===chatId) || null;
    if (!currentChat) return;

    if (window.innerWidth <= 900) {
      document.getElementById('sidebar').classList.add('mobile-hidden');
    }

    const contact = getChatContact(currentChat);

    // Header
    const av = document.getElementById('chatHeaderAvatar');
    if (av) {
      av.innerHTML='';
      const avEl = createAvatar(contact,'md'); av.appendChild(avEl);
      if (contact?.online && !currentChat.isGroup) {
        const dot = document.createElement('div'); dot.className='online-dot'; av.appendChild(dot);
      }
    }
    document.getElementById('chatHeaderName').textContent = contact?.name || 'Chat';
    document.getElementById('chatHeaderStatus').textContent = currentChat.isGroup
      ? `${currentChat.participants?.length||0} members`
      : (contact?.online ? 'online' : contact?.lastSeen ? `last seen ${fmtTime(contact.lastSeen)}` : 'offline');
    document.getElementById('chatHeaderStatus').className = `chat-header-status${contact?.online&&!currentChat.isGroup?' online':''}`;

    // Show chat window
    document.getElementById('welcomeScreen').classList.add('hidden');
    const cw = document.getElementById('chatWindow');
    cw.classList.remove('hidden'); cw.style.display='flex';
    document.getElementById('backBtn').style.display = window.innerWidth<=900 ?'flex':'none';

    // Active state
    document.querySelectorAll('.chat-item').forEach(el=>el.classList.toggle('active',el.dataset.id===chatId));

    // Load messages
    const chatIdx = chats.findIndex(c => c._id === chatId);
    if (chatIdx !== -1) { 
      chats[chatIdx].unreadCount = 0; 
      updateAppBadge(); 
      if (document.getElementById('chatList')) renderChatList(document.getElementById('searchInput')?.value || ''); 
    }
    
    await loadMessages(chatId);
    SocketClient.markRead(chatId);
    SocketClient.joinChat(chatId);
    setTimeout(() => { document.getElementById('messageInput')?.focus(); }, 100);
  } catch (err) {
    console.error(err);
    showToast('UI Error: ' + err.message);
  }
}

// ── Load Messages ─────────────────────────────────────────────────────────────
async function loadMessages(chatId) {
  try {
    const res  = await API.getMessages(chatId);
    const data = await res.json();
    if (data.success) {
      messages[chatId] = data.messages;
      renderMessages(chatId);
      scrollBottom();
    }
  } catch(e) { showToast('Failed to load messages'); }
}

// ── Render Messages ───────────────────────────────────────────────────────────
function renderMessages(chatId) {
  const area = document.getElementById('messagesArea');
  const msgs = messages[chatId] || [];
  area.innerHTML = '';

  if (!msgs.length) {
    area.innerHTML = `<div style="display:flex;justify-content:center;margin:20px"><div class="date-chip">No messages yet — say hello! 👋</div></div>`;
    return;
  }

  let lastDate = null;
  msgs.forEach(msg => {
    if (msg.isDeleted) return;
    const isMe = msg.sender?.id === currentUser?.id || msg.sender === currentUser?.id;
    const msgDate = new Date(msg.createdAt || msg.time);

    if (!lastDate || !sameDay(lastDate, msgDate)) {
      const sep=document.createElement('div'); sep.className='date-separator';
      sep.innerHTML=`<span class="date-chip">${fmtDateSep(msgDate)}</span>`;
      area.appendChild(sep); lastDate=msgDate;
    }

    const wrapper = document.createElement('div');
    wrapper.className = `message-wrapper ${isMe?'sent':'received'}`;
    wrapper.dataset.msgId = msg._id;

    const groupSender = !isMe && currentChat?.isGroup
      ? `<div class="sender-name" style="color:${msg.sender?.avatarColor||'#00b4d8'}">${esc(msg.sender?.name?.split(' ')[0]||'')}</div>` : '';

    const edited = msg.isEdited ? `<span style="font-size:10px;color:var(--muted);margin-right:4px;">(edited)</span>` : '';
    const status = isMe ? readStatus(msg) : '';

    let bubbleContent = fmtText(msg.content||'');
    if (msg.type === 'audio') {
      bubbleContent = `<audio controls src="${msg.content}" style="max-width:100%;height:40px;outline:none;border-radius:20px;"></audio>`;
    } else if (msg.type === 'image') {
      bubbleContent = `<img src="${msg.fileUrl}" alt="Attachment" style="max-width:240px;border-radius:8px;cursor:pointer;margin-bottom:4px;display:block;background:rgba(255,255,255,0.1);" onclick="window.open('${msg.fileUrl}', '_blank')"/>
                       ${msg.content && msg.content !== '📷 Image' ? fmtText(msg.content) : ''}`;
    } else if (msg.type === 'file' || msg.fileUrl) {
      bubbleContent = `<div style="display:flex;align-items:center;background:rgba(0,0,0,0.1);padding:8px 12px;border-radius:8px;margin-bottom:4px;cursor:pointer;" onclick="window.open('${msg.fileUrl}', '_blank')">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:8px;"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>
        <div style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;color:var(--cyan);">${esc(msg.fileName || 'Document')}</div>
      </div>${msg.content && !msg.content.startsWith('📎 ') ? fmtText(msg.content) : ''}`;
    }

    wrapper.innerHTML = `
      <div class="message-bubble">
        ${groupSender}
        <div class="message-text">${bubbleContent}</div>
        <div class="message-meta">${edited}<span class="message-time">${fmtMsgTime(msg.createdAt||msg.time)}</span>${status}</div>
      </div>`;

    wrapper.addEventListener('contextmenu', e=>{ e.preventDefault(); showCtxMenu(e.clientX,e.clientY,msg); });
    area.appendChild(wrapper);
  });
}

function fmtText(t) {
  t = esc(t);
  t = t.replace(/\*([^*]+)\*/g,'<strong>$1</strong>');
  t = t.replace(/_([^_]+)_/g,'<em>$1</em>');
  t = t.replace(/~([^~]+)~/g,'<del>$1</del>');
  t = t.replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" style="color:#48cae4" target="_blank" rel="noopener">$1</a>');
  return t;
}

function scrollBottom(smooth=false) {
  const a=document.getElementById('messagesArea');
  a.scrollTo({top:a.scrollHeight,behavior:smooth?'smooth':'auto'});
}

// ── Send Message ──────────────────────────────────────────────────────────────
async function sendMessage() {
  const input  = document.getElementById('messageInput');
  const text   = input.value.trim();
  if (!text || !currentChatId) return;

  input.value=''; input.style.height='auto'; toggleSendMic();
  document.getElementById('emojiPicker').classList.remove('open');
  SocketClient.stopTyping(currentChatId);

  // Optimistic message
  const tempMsg = { _id:`temp_${Date.now()}`, sender:{id:currentUser.id,name:currentUser.name,avatarColor:currentUser.avatarColor}, content:text, createdAt:new Date(), status:'sent' };
  if (!messages[currentChatId]) messages[currentChatId]=[];
  messages[currentChatId].push(tempMsg);
  renderMessages(currentChatId);
  scrollBottom(true);

  try {
    // Persist via REST (which will instantly broadcast to the socket room)
    const res = await API.sendMessage(currentChatId, {content:text});
    const data = await res.json();
    if (data.success) {
      playSound('send');
      // Replace temp message
      const idx = messages[currentChatId].findIndex(m=>m._id===tempMsg._id);
      if (idx !== -1) messages[currentChatId][idx] = { ...data.message, status:'delivered' };
      renderMessages(currentChatId);
      // Update chat list
      const chatIdx = chats.findIndex(c=>c._id===currentChatId);
      if (chatIdx!==-1) { chats[chatIdx].lastMessage = data.message; chats[chatIdx].lastActivity = new Date(); }
      renderChatList(document.getElementById('searchInput').value);
    }
  } catch(e) {
    showToast('Message failed to send');
    messages[currentChatId] = messages[currentChatId].filter(m=>m._id!==tempMsg._id);
    renderMessages(currentChatId);
  }
}

// ── Socket Event Handlers ─────────────────────────────────────────────────────
window.onNewMessage = (data) => {
  const { chatId, message } = data;
  if (!messages[chatId]) messages[chatId]=[];
  // Avoid duplicates
  if (!messages[chatId].find(m=>m._id===message._id)) messages[chatId].push(message);
  if (chatId===currentChatId) { 
    renderMessages(chatId); scrollBottom(true); SocketClient.markRead(chatId); 
    // Play receive sound only if it's from someone else
    if (message.sender._id !== currentUser.id && message.sender._id !== currentUser._id) playSound('receive');
  } else {
    // Play receive sound and increment badge
    playSound('receive');
  }

  const ci = chats.findIndex(c=>c._id===chatId);
  if (ci!==-1) { 
    chats[ci].lastMessage=message; 
    chats[ci].lastActivity=new Date(); 
    if (chatId !== currentChatId) chats[ci].unreadCount = (chats[ci].unreadCount || 0) + 1;
    updateAppBadge();
    renderChatList(document.getElementById('searchInput').value);
  } else {
    // Completely new chat we haven't cached yet. Fetch full object from API!
    loadChats();
  }
  // Notification
  if (chatId!==currentChatId && Notification.permission==='granted') {
    new Notification(`TheElect Connect – ${message.sender?.name||'Someone'}`, {
      body: message.content,
      icon: '/icons/icon-192x192.png',
      badge:'/icons/icon-72x72.png'
    });
  }
};

window.onUserTyping = ({ chatId, userId, userName }) => {
  if (chatId!==currentChatId || userId===currentUser.id) return;
  document.getElementById('typingIndicator').classList.add('visible');
  document.getElementById('typingName').textContent = currentChat?.isGroup ? `${userName} is typing` : '';
  clearTimeout(typingTimers[chatId]);
  typingTimers[chatId] = setTimeout(()=>document.getElementById('typingIndicator').classList.remove('visible'), 3000);
};

window.onUserStopTyping = ({ chatId }) => {
  if (chatId!==currentChatId) return;
  document.getElementById('typingIndicator').classList.remove('visible');
};

window.onUserOnline = ({ userId, online, lastSeen }) => {
  chats.forEach(c=>{ if(!c.isGroup) c.participants?.forEach(p=>{ if(p.id===userId||p._id===userId){ p.online=online; if(lastSeen) p.lastSeen=lastSeen; }}); });
  if (currentChat && !currentChat.isGroup) {
    const contact = getChatContact(currentChat);
    if (contact?.id===userId) {
      document.getElementById('chatHeaderStatus').textContent = online?'online':`last seen ${fmtTime(lastSeen||new Date())}`;
      document.getElementById('chatHeaderStatus').className=`chat-header-status${online?' online':''}`;
    }
  }
  renderChatList();
};

window.onMessagesRead = ({ chatId }) => {
  if (messages[chatId]) messages[chatId].forEach(m=>{ if(m.sender?.id===currentUser.id) m.status='read'; });
  if (chatId===currentChatId) renderMessages(chatId);
};

window.onMessageDelivered = ({ chatId, deliveredTo }) => {
  if (messages[chatId]) messages[chatId].forEach(m=>{ if(m.sender?.id===currentUser.id && m.status==='sent') m.status='delivered'; });
  if (chatId===currentChatId) renderMessages(chatId);
};

window.onMessageDeleted = ({ chatId, messageId, deleteFor, deletedBy }) => {
  if (!messages[chatId]) return;
  const myId = currentUser?.id || currentUser?._id;
  if (deleteFor === 'me' && deletedBy === myId) {
    // Remove from local array for the person who deleted it for themselves
    messages[chatId] = messages[chatId].filter(x => x._id !== messageId);
  } else {
    // Mark as deleted for everyone
    const m = messages[chatId].find(x => x._id === messageId);
    if (m) { m.isDeleted = true; m.content = 'This message was deleted'; }
  }
  if (chatId === currentChatId) renderMessages(chatId);
};

// ── Context Menu ──────────────────────────────────────────────────────────────
let ctxTarget = null;
function showCtxMenu(x,y,msg) {
  ctxTarget = msg;
  const cm = document.getElementById('contextMenu');
  cm.style.left=`${Math.min(x,window.innerWidth-180)}px`;
  cm.style.top=`${Math.min(y,window.innerHeight-180)}px`;
  cm.classList.add('open');
  // Show/hide "delete for everyone" only for own messages
  const isMe = msg.sender?.id===currentUser.id;
  cm.querySelector('[data-action="deleteAll"]').style.display = isMe ? '' : 'none';
}

document.getElementById('contextMenu').addEventListener('click', async(e)=>{
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (!action || !ctxTarget) { document.getElementById('contextMenu').classList.remove('open'); return; }
  const msg = ctxTarget;
  switch(action) {
    case 'copy': navigator.clipboard.writeText(msg.content||'').then(()=>showToast('Copied!')); break;
    case 'reply': document.getElementById('messageInput').value=`> ${msg.content}\n`; document.getElementById('messageInput').focus(); toggleSendMic(); break;
    case 'deleteMe': SocketClient.deleteMessage(currentChatId, msg._id, 'me'); break;
    case 'deleteAll': SocketClient.deleteMessage(currentChatId, msg._id, 'everyone'); break;
  }
  document.getElementById('contextMenu').classList.remove('open');
  ctxTarget=null;
});

// ── Emoji Picker ──────────────────────────────────────────────────────────────
const EMOJIS = {
  '😀':['😀','😃','😄','😁','😆','😅','🤣','😂','🙂','😊','😇','🥰','😍','😘','😗','😚','😙','🥲','😏','😒','🙄','😬'],
  '❤️':['❤️','🧡','💛','💚','💙','💜','🖤','🤍','💔','❣️','💕','💞','💓','💗','💖','💘'],
  '👍':['👍','👎','👊','✊','👏','🙌','🤝','🙏','✌️','🤞','🤟','👌','💪','🦾'],
  '🐶':['🐶','🐱','🐭','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐸','🦄'],
  '🍎':['🍎','🍊','🍋','🍇','🍓','🍒','🍑','🥭','🍍','🥝','🍅','🍕','🍔','🍟','🌮','🍰','🎂'],
  '⚽':['⚽','🏀','🏈','⚾','🎾','🏐','🏉','🎱','🏓','🏸','⛳','🎯','🎳'],
  '🚗':['🚗','🚕','🚙','✈️','🚀','🛸','🚁','🚂','🚢','⛵','🏍️','🚲'],
  '💡':['💡','🔦','📱','💻','🖥️','📷','📞','📺','📻','🔋','💾','📡'],
};
let emojiCat = '😀';

function initEmoji() {
  const cats = document.getElementById('emojiCategories');
  Object.keys(EMOJIS).forEach(cat=>{
    const b=document.createElement('button'); b.className=`emoji-cat-btn${cat===emojiCat?' active':''}`;
    b.textContent=cat; b.addEventListener('click',()=>{ emojiCat=cat; cats.querySelectorAll('.emoji-cat-btn').forEach(x=>x.classList.remove('active')); b.classList.add('active'); renderEmojis(EMOJIS[cat]); });
    cats.appendChild(b);
  });
  renderEmojis(EMOJIS[emojiCat]);
  document.getElementById('emojiSearch').addEventListener('input', e=>{
    const q=e.target.value.toLowerCase();
    renderEmojis(q ? Object.values(EMOJIS).flat().filter(em=>em.includes(q)).slice(0,48) : EMOJIS[emojiCat]);
  });
}

function renderEmojis(list) {
  const g=document.getElementById('emojiGrid'); g.innerHTML='';
  list.forEach(em=>{ const d=document.createElement('div'); d.className='emoji-item'; d.textContent=em;
    d.addEventListener('click',()=>{ insertAtCursor(document.getElementById('messageInput'),em); toggleSendMic(); });
    g.appendChild(d); });
}

function insertAtCursor(el,txt) {
  const s=el.selectionStart,e=el.selectionEnd;
  el.value=el.value.slice(0,s)+txt+el.value.slice(e);
  el.selectionStart=el.selectionEnd=s+txt.length; el.focus(); autoResize(el);
}

// ── Info Panel ────────────────────────────────────────────────────────────────
function openInfoPanel() {
  if (!currentChat) return;
  const contact = getChatContact(currentChat);
  isInfoOpen=true;
  const panel = document.getElementById('info-panel'); panel.classList.add('open');
  const content = document.getElementById('infoPanelContent');
  content.innerHTML='';

  const avatarSec=document.createElement('div'); avatarSec.className='info-avatar-section';
  avatarSec.appendChild(createAvatar(contact,'xl'));
  avatarSec.innerHTML+=`<h2>${esc(contact?.name||'')}</h2><div class="${contact?.online&&!currentChat.isGroup?'online-status':'offline-status'}">${contact?.online&&!currentChat.isGroup?'● online':currentChat.isGroup?`${currentChat.participants?.length||0} members`:`Last seen ${fmtTime(contact?.lastSeen||new Date())}`}</div>`;
  content.appendChild(avatarSec);

  if (!currentChat.isGroup && contact?.email) {
    const s=document.createElement('div'); s.className='info-section';
    s.innerHTML=`<h3>Email</h3><div class="info-text">${esc(contact.email)}</div>`;
    content.appendChild(s);
  }

  const statusSec=document.createElement('div'); statusSec.className='info-section';
  statusSec.innerHTML=`<h3>${currentChat.isGroup?'Description':'Status'}</h3><div class="info-text">${esc(currentChat.isGroup&&currentChat.description||contact?.status||'Hey there! I am using TheElect Connect.')}</div>`;
  content.appendChild(statusSec);
}

function closeInfoPanel() { isInfoOpen=false; document.getElementById('info-panel').classList.remove('open'); }

// ── User search for new chat ──────────────────────────────────────────────────
async function searchUsers(q) {
  const list = document.getElementById('userSearchResults');
  if (!q || q.length < 2) { list.innerHTML='<div style="padding:12px;text-align:center;color:var(--muted);font-size:13px;">Type a name or email to search</div>'; return; }
  list.innerHTML='<div style="padding:12px;text-align:center;color:var(--muted);font-size:13px;">Searching...</div>';
  try {
    const res=await API.searchUsers(q); const data=await res.json();
    if (!data.users?.length) { list.innerHTML='<div style="padding:12px;text-align:center;color:var(--muted);font-size:13px;">The user is not on TheElect Connect</div>'; return; }
    list.innerHTML='';
    data.users.forEach(u=>{
      const item=document.createElement('div'); item.className='chat-item'; item.style.borderBottom='1px solid var(--border)';
      const av=createAvatar(u,''); av.style.cssText='width:40px;height:40px;font-size:13px;flex-shrink:0;';
      item.appendChild(av);
      const info=document.createElement('div'); info.style.marginLeft='12px';
      info.innerHTML=`<div style="font-weight:500;font-size:14px;">${esc(u.name)}</div><div style="font-size:12px;color:var(--muted);">${esc(u.email)}</div>`;
      item.appendChild(info);
      item.addEventListener('click', async()=>{
        closeAllModals();
        const res2=await API.createChat({userId: u._id || u.id}); const data2=await res2.json();
        if (data2.success) { if (!chats.find(c=>c._id===data2.chat._id)) chats.unshift(data2.chat); renderChatList(); openChat(data2.chat._id); }
        else showToast(data2.message||'Failed to open chat');
      });
      list.appendChild(item);
    });
  } catch { list.innerHTML='<div style="padding:12px;text-align:center;color:var(--muted);">Error searching</div>'; }
}

// ── Input helpers ─────────────────────────────────────────────────────────────
function autoResize(el) { el.style.height='auto'; el.style.height=Math.min(el.scrollHeight,130)+'px'; }
function toggleSendMic() {
  const has=document.getElementById('messageInput').value.trim().length>0;
  document.getElementById('sendBtn').classList.toggle('hidden',!has);
  document.getElementById('micBtn').classList.toggle('hidden',has);
}

// ── Logout ────────────────────────────────────────────────────────────────────
async function logout() {
  try { await API.logout({refreshToken:Auth.getRefreshToken()}); } catch(_){}
  SocketClient.disconnect();
  Auth.clearSession();
  Auth.redirectToAuth();
}

// ── PWA install ───────────────────────────────────────────────────────────────
window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); deferredInstall=e; document.getElementById('installBanner').classList.add('visible'); });
window.addEventListener('appinstalled', ()=>{ document.getElementById('installBanner').classList.remove('visible'); showToast('TheElect Connect installed! 🎉'); });
document.getElementById('installBtn').addEventListener('click', async()=>{
  if(deferredInstall){ deferredInstall.prompt(); const {outcome}=await deferredInstall.userChoice; if(outcome==='accepted')showToast('Installing...'); deferredInstall=null; }
  else showToast('Use browser menu → Add to Home Screen');
  document.getElementById('installBanner').classList.remove('visible');
});
document.getElementById('installDismiss').addEventListener('click',()=>document.getElementById('installBanner').classList.remove('visible'));

// ── Service Worker ────────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            // New content is available and waiting.
          }
        });
      });
    }).catch(()=>{});

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      console.log('New Service Worker activated, reloading page silently...');
      window.location.reload();
    });
  });
}

// ── Event Listeners ───────────────────────────────────────────────────────────
document.getElementById('searchInput').addEventListener('input', e=>{ clearTimeout(searchTimeout); searchTimeout=setTimeout(()=>renderChatList(e.target.value),200); });
document.getElementById('messageInput').addEventListener('input', e=>{ autoResize(e.target); toggleSendMic(); SocketClient.typing(currentChatId); });
document.getElementById('messageInput').addEventListener('keydown', e=>{ if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage();} });
document.getElementById('sendBtn').addEventListener('click', sendMessage);
/* === Voice Note Logic === */
let mediaRecorder = null;
let audioChunks = [];
let recordingStream = null;

async function startRecording() {
  if (!currentChatId) return;
  try {
    recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(recordingStream);
    audioChunks = [];
    mediaRecorder.ondataavailable = e => { if (e.data.size > 0) audioChunks.push(e.data); };
    mediaRecorder.onstop = async () => {
      recordingStream.getTracks().forEach(t => t.stop());
      const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
      audioChunks = [];
      if (audioBlob.size > 100) {
        const fd = new FormData();
        fd.append('audio', audioBlob, 'voicenote.webm');
        try {
          const res = await API.uploadVoiceNote(currentChatId, fd);
          const data = await res.json();
          if (data.success) playSound('send');
          else showToast(data.message || 'Failed to send voice note');
        } catch (err) {
          showToast('Error uploading voice note');
        }
      }
    };
    mediaRecorder.start();
    document.getElementById('micBtn').style.color = 'red';
  } catch (err) {
    showToast('Microphone access denied or unavailable 🎤');
  }
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
    document.getElementById('micBtn').style.color = '';
  }
}

const micBtn = document.getElementById('micBtn');
micBtn.addEventListener('mousedown', startRecording);
micBtn.addEventListener('mouseup', stopRecording);
micBtn.addEventListener('mouseleave', stopRecording);
micBtn.addEventListener('touchstart', (e) => { e.preventDefault(); startRecording(); });
micBtn.addEventListener('touchend', (e) => { e.preventDefault(); stopRecording(); });
micBtn.addEventListener('touchcancel', (e) => { e.preventDefault(); stopRecording(); });
document.getElementById('emojiBtn').addEventListener('click', e=>{ e.stopPropagation(); document.getElementById('emojiPicker').classList.toggle('open'); });
// Setup File Upload Input
let fileInput = document.getElementById('chatFileInput');
if (!fileInput) {
  fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.id = 'chatFileInput';
  fileInput.accept = '*/*';
  fileInput.style.display = 'none';
  document.body.appendChild(fileInput);
  
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file || !currentChatId) return;
    const isImage = file.type.startsWith('image/');
    if (file.size > 10 * 1024 * 1024) return showToast('File too large (Max 10MB)');
    
    // Optional basic preview UI or caption
    const fd = new FormData();
    fd.append('file', file);
    // Send immediately since no caption UI is built yet
    showToast(`Uploading ${isImage ? 'image' : 'file'}...`, 2000);
    try {
      const res = await API.uploadFile(currentChatId, fd);
      const data = await res.json();
      if (data.success) { playSound('send'); showToast('File sent!'); }
      else { showToast(data.message || 'Upload failed'); }
    } catch {
      showToast('Network error uploading file');
    }
    fileInput.value = '';
  });
}

document.getElementById('attachBtn').addEventListener('click', ()=>{ if(currentChatId) fileInput.click(); else showToast('Open a chat to attach files'); });
document.getElementById('backBtn').addEventListener('click', ()=>{ document.getElementById('sidebar').classList.remove('hidden'); document.getElementById('chatWindow').classList.add('hidden'); document.getElementById('welcomeScreen').classList.remove('hidden'); currentChatId=null; });
document.getElementById('menuBtn').addEventListener('click', e=>{ e.stopPropagation(); document.getElementById('mainMenu').classList.toggle('open'); });
document.getElementById('newChatBtn').addEventListener('click', ()=>{ document.getElementById('newChatModal').classList.add('open'); document.getElementById('newChatSearch').value=''; document.getElementById('userSearchResults').innerHTML='<div style="padding:12px;text-align:center;color:var(--muted);font-size:13px;">Type a name or email to search</div>'; setTimeout(()=>document.getElementById('newChatSearch').focus(),100); });
document.getElementById('newChatSearch').addEventListener('input', e=>{ clearTimeout(userSearchTimeout); userSearchTimeout=setTimeout(()=>searchUsers(e.target.value),300); });
document.getElementById('newChatCancel').addEventListener('click', closeAllModals);
document.getElementById('newChatModal').addEventListener('click', e=>{ if(e.target===document.getElementById('newChatModal'))closeAllModals(); });
document.getElementById('fabNewChat').addEventListener('click', ()=>document.getElementById('newChatBtn').click());

/* === Profile UI === */
document.getElementById('profileBtn').addEventListener('click', () => {
  closeAllDropdowns();
  document.getElementById('profileModal').classList.add('open');
  document.getElementById('profileNameInput').value = currentUser.name || '';
  document.getElementById('profileStatusInput').value = currentUser.status || '';
  const avContainer = document.getElementById('profileAvatarPreview');
  avContainer.innerHTML = '';
  avContainer.appendChild(createAvatar(currentUser, 'xl'));
});
document.getElementById('profileCancelBtn').addEventListener('click', closeAllModals);
document.getElementById('profileChangeAvatarBtn').addEventListener('click', () => document.getElementById('profileAvatarInput').click());
document.getElementById('profileAvatarInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = document.createElement('img'); img.src = ev.target.result;
      img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%;';
      document.getElementById('profileAvatarPreview').innerHTML = ''; document.getElementById('profileAvatarPreview').appendChild(img);
    };
    reader.readAsDataURL(file);
  }
});
document.getElementById('profileSaveBtn').addEventListener('click', async () => {
  const btn = document.getElementById('profileSaveBtn');
  btn.textContent = 'Saving...'; btn.disabled = true;
  const file = document.getElementById('profileAvatarInput').files[0];
  if (file) {
    const fd = new FormData(); fd.append('avatar', file);
    try {
      const res = await API.uploadAvatar(fd); const data = await res.json();
      if (data.success) currentUser.avatar = data.avatar;
    } catch(e) {}
  }
  const name = document.getElementById('profileNameInput').value.trim();
  const status = document.getElementById('profileStatusInput').value.trim();
  try {
    const res = await API.updateProfile({ name, status }); const data = await res.json();
    if (data.success) {
      currentUser.name = data.user.name; currentUser.status = data.user.status;
      Auth.setSession(Auth.getAccessToken(), Auth.getRefreshToken(), currentUser);
      initUserUI(); closeAllModals(); showToast('Profile updated!');
    } else { showToast(data.message || 'Update failed'); }
  } catch(e) { showToast('Update failed'); }
  btn.textContent = 'Save'; btn.disabled = false;
});

/* === Group UI === */
let groupSelectedUsers = [];
document.getElementById('newGroupBtn').addEventListener('click', () => {
  closeAllDropdowns(); document.getElementById('newGroupModal').classList.add('open');
  groupSelectedUsers = []; document.getElementById('groupNameInput').value = '';
  document.getElementById('groupSearchInput').value = ''; document.getElementById('groupParticipantCount').textContent = '0';
  document.getElementById('groupCreateBtn').disabled = true;
  document.getElementById('groupParticipantsList').innerHTML = '<div style="padding:12px;text-align:center;color:var(--muted);font-size:13px;">Type a name or email to search</div>';
});
document.getElementById('groupCancelBtn').addEventListener('click', closeAllModals);
let groupSearchTimeout = null;
document.getElementById('groupSearchInput').addEventListener('input', (e) => {
  clearTimeout(groupSearchTimeout);
  groupSearchTimeout = setTimeout(async () => {
    const q = e.target.value; const list = document.getElementById('groupParticipantsList');
    if (!q || q.length < 2) { list.innerHTML='<div style="padding:12px;text-align:center;color:var(--muted);font-size:13px;">Type a name or email to search</div>'; return; }
    list.innerHTML='<div style="padding:12px;text-align:center;color:var(--muted);font-size:13px;">Searching...</div>';
    try {
      const res = await API.searchUsers(q); const data = await res.json();
      if (!data.users?.length) { list.innerHTML='<div style="padding:12px;text-align:center;color:var(--muted);font-size:13px;">The user is not on TheElect Connect</div>'; return; }
      list.innerHTML = '';
      data.users.forEach(u => {
        const item = document.createElement('div'); item.className = 'chat-item'; item.style.borderBottom = '1px solid var(--border)';
        const isSelected = groupSelectedUsers.some(su => (su._id || su.id) === (u._id || u.id));
        const av = createAvatar(u, ''); av.style.cssText = 'width:40px;height:40px;flex-shrink:0;';
        const info = document.createElement('div'); info.style.marginLeft = '12px'; info.style.flex = '1';
        info.innerHTML = `<div style="font-weight:500;font-size:14px;">${esc(u.name)}</div>`;
        const check = document.createElement('div');
        check.style.cssText = `width:20px;height:20px;border-radius:4px;border:2px solid ${isSelected ? 'var(--cyan)' : 'var(--muted)'};display:flex;align-items:center;justify-content:center;background:${isSelected ? 'var(--cyan)' : 'transparent'};color:white;`;
        if (isSelected) check.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>';
        item.appendChild(av); item.appendChild(info); item.appendChild(check);
        item.addEventListener('click', () => {
          if (isSelected) { groupSelectedUsers = groupSelectedUsers.filter(su => (su._id || su.id) !== (u._id || u.id)); }
          else { groupSelectedUsers.push(u); }
          document.getElementById('groupParticipantCount').textContent = groupSelectedUsers.length;
          document.getElementById('groupCreateBtn').disabled = groupSelectedUsers.length === 0 || !document.getElementById('groupNameInput').value.trim();
          document.getElementById('groupSearchInput').dispatchEvent(new Event('input')); // Re-render
        });
        list.appendChild(item);
      });
    } catch {}
  }, 300);
});
document.getElementById('groupNameInput').addEventListener('input', (e) => {
  document.getElementById('groupCreateBtn').disabled = groupSelectedUsers.length === 0 || !e.target.value.trim();
});
document.getElementById('groupCreateBtn').addEventListener('click', async () => {
  const name = document.getElementById('groupNameInput').value.trim();
  const participantIds = groupSelectedUsers.map(u => u._id || u.id);
  const btn = document.getElementById('groupCreateBtn'); btn.textContent = 'Creating...'; btn.disabled = true;
  try {
    const res = await API.createGroup({ name, participantIds }); const data = await res.json();
    if (data.success) {
      chats.unshift(data.chat); renderChatList(); openChat(data.chat._id);
      closeAllModals(); showToast('Group created!');
    } else { showToast(data.message || 'Failed to create group'); }
  } catch { showToast('Failed to create group'); }
  btn.textContent = 'Create'; btn.disabled = false;
});

document.getElementById('notifBtn').addEventListener('click', ()=>{ closeAllDropdowns(); Notification.requestPermission().then(p=>showToast(p==='granted'?'Notifications enabled 🔔':'Notifications blocked')); });
document.getElementById('mainRefreshBtn').addEventListener('click', ()=>{ window.location.reload(true); });
document.getElementById('logoutBtn').addEventListener('click', ()=>{ closeAllDropdowns(); logout(); });
document.getElementById('chatHeaderInfo').addEventListener('click', openInfoPanel);
document.getElementById('chatHeaderAvatar').addEventListener('click', openInfoPanel);
document.getElementById('closeInfoBtn').addEventListener('click', closeInfoPanel);
document.getElementById('viewContactBtn').addEventListener('click', ()=>{ closeAllDropdowns(); openInfoPanel(); });
document.getElementById('clearChatBtn').addEventListener('click', ()=>{ closeAllDropdowns(); if(currentChatId){ messages[currentChatId]=[]; renderMessages(currentChatId); } });
document.getElementById('refreshAppBtn').addEventListener('click', ()=>{ window.location.reload(true); });
document.getElementById('blockBtn').addEventListener('click', ()=>{ closeAllDropdowns(); showToast('Contact blocked'); });
document.getElementById('videoCallBtn').addEventListener('click', ()=>{
  if (!currentChatId || !currentChat) return;
  const targets = currentChat.participants.map(p => p.id || p._id).filter(id => id !== currentUser.id);
  CallManager.startCall(currentChatId, true, targets);
});
document.getElementById('voiceCallBtn').addEventListener('click', ()=>{
  if (!currentChatId || !currentChat) return;
  const targets = currentChat.participants.map(p => p.id || p._id).filter(id => id !== currentUser.id);
  CallManager.startCall(currentChatId, false, targets);
});

document.querySelectorAll('.tab-btn').forEach(b=>b.addEventListener('click', ()=>{ 
  document.querySelectorAll('.tab-btn').forEach(x=>x.classList.remove('active')); 
  b.classList.add('active'); 
  const t = b.dataset.tab;
  document.getElementById('chatList').classList.toggle('hidden', t !== 'chats');
  const sList = document.getElementById('statusList');
  if (sList) sList.classList.toggle('hidden', t !== 'status');
  if (t === 'status') {
    if (window.StatusManager) window.StatusManager.renderList();
    const fab = document.getElementById('fabNewChat');
    if (fab) {
      fab.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';
      fab.onclick = () => { document.getElementById('statusUploadModal')?.classList.add('open'); document.getElementById('statusMediaInput').value = ''; };
    }
  } else {
    const fab = document.getElementById('fabNewChat');
    if (fab) {
      fab.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>';
      fab.onclick = () => { document.getElementById('newChatModal')?.classList.add('open'); setTimeout(() => document.getElementById('newChatSearch')?.focus(), 100); };
    }
  }
  if (t === 'contacts') {
    document.getElementById('newChatBtn').click();
    document.querySelector('.tab-btn[data-tab="chats"]').click(); // Revert back instantly
  } 
}));
document.getElementById('chatMenuBtn').addEventListener('click', e=>{ e.stopPropagation(); document.getElementById('chatMenu').classList.toggle('open'); });
document.addEventListener('click', e=>{ if(!e.target.closest('.dropdown'))closeAllDropdowns(); if(!e.target.closest('#emojiBtn')&&!e.target.closest('#emojiPicker'))document.getElementById('emojiPicker')?.classList.remove('open'); if(!e.target.closest('#contextMenu'))document.getElementById('contextMenu')?.classList.remove('open'); });
document.addEventListener('keydown', e=>{ if(e.key==='Escape'){closeAllDropdowns();closeAllModals();closeInfoPanel();document.getElementById('emojiPicker')?.classList.remove('open');} });
window.addEventListener('resize',()=>{ const m=window.innerWidth<=900; const b=document.getElementById('backBtn'); if(b) b.style.display=m&&currentChatId?'flex':'none'; });

// ── Back Button ──────────────────────────────────────────────────────
const backBtn = document.getElementById('backBtn');
if (backBtn) backBtn.addEventListener('click', () => {
  document.getElementById('sidebar').classList.remove('mobile-hidden');
  document.getElementById('chatWindow').classList.add('hidden');
  document.getElementById('welcomeScreen').classList.remove('hidden');
  currentChatId = null;
});

// ── Status Upload ─────────────────────────────────────────────────────
let statusFile = null;
const statusMediaInput = document.getElementById('statusMediaInput');
const statusImgPreview = document.getElementById('statusImgPreview');
const statusVidPreview = document.getElementById('statusVidPreview');
const statusPromptText = document.getElementById('statusPromptText');
const statusUploadBtn = document.getElementById('statusUploadBtn');

if (statusMediaInput) {
  statusMediaInput.addEventListener('change', (e) => {
    statusFile = e.target.files[0];
    if (!statusFile) return;
    const url = URL.createObjectURL(statusFile);
    if (statusFile.type.startsWith('image/')) {
      statusImgPreview.src = url; statusImgPreview.classList.remove('hidden');
      statusVidPreview.classList.add('hidden');
    } else {
      statusVidPreview.src = url; statusVidPreview.classList.remove('hidden');
      statusImgPreview.classList.add('hidden');
    }
    statusPromptText.style.display = 'none';
    statusUploadBtn.disabled = false;
  });
}

if (statusUploadBtn) {
  statusUploadBtn.addEventListener('click', async () => {
    if (!statusFile) return;
    statusUploadBtn.textContent = 'Uploading...';
    statusUploadBtn.disabled = true;
    try {
      const fd = new FormData();
      fd.append('media', statusFile);
      fd.append('caption', document.getElementById('statusCaptionInput')?.value || '');
      const res = await fetch('/api/status', { method: 'POST', headers: { Authorization: `Bearer ${Auth.getAccessToken()}` }, body: fd });
      const data = await res.json();
      if (data.success) {
        showToast('Status posted! ✨');
        document.getElementById('statusUploadModal').classList.remove('open');
        statusFile = null; statusImgPreview.classList.add('hidden'); statusVidPreview.classList.add('hidden');
        statusPromptText.style.display = ''; statusMediaInput.value = '';
      } else {
        showToast(data.message || 'Upload failed');
      }
    } catch { showToast('Network error'); }
    statusUploadBtn.textContent = 'Status Upload';
    statusUploadBtn.disabled = false;
  });
}

document.getElementById('statusCancelBtn')?.addEventListener('click', () => {
  document.getElementById('statusUploadModal').classList.remove('open');
  statusFile = null;
  if (statusImgPreview) { statusImgPreview.classList.add('hidden'); statusImgPreview.src = ''; }
  if (statusVidPreview) { statusVidPreview.classList.add('hidden'); statusVidPreview.src = ''; }
  if (statusPromptText) statusPromptText.style.display = '';
  if (statusMediaInput) statusMediaInput.value = '';
  if (statusUploadBtn) statusUploadBtn.disabled = true;
});

// ── App Init ──────────────────────────────────────────────────────────────────
async function init() {
  initUserUI();
  initEmoji();

  // Verify session is still valid
  try {
    const res=await API.getMe(); const data=await res.json();
    if(data.success){ currentUser=data.user; window.currentUser=currentUser; Auth.setSession(Auth.getAccessToken(),Auth.getRefreshToken(),data.user); initUserUI(); }
    else { Auth.clearSession(); Auth.redirectToAuth(); return; }
  } catch { Auth.clearSession(); Auth.redirectToAuth(); return; }

  // Connect socket
  SocketClient.connect(Auth.getAccessToken());

  // Load chats
  await loadChats();

  // Open first chat on desktop
  if (window.innerWidth>768 && chats.length) setTimeout(()=>openChat(chats[0]._id), 100);

  // Initialize WebRTC Call Manager
  CallManager.init();

  console.log('%c⚡ TheElect Connect Ready', 'color:#00b4d8;font-weight:bold;font-size:16px;');
}

init();
