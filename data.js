// =============================================
// DEMO DATA - Contacts, Chats, Messages
// =============================================

const CURRENT_USER = {
  id: 'me',
  name: 'You',
  avatar: null,
  initials: 'YO',
  status: 'Hey there! I am using ChatApp.',
  phone: '+1 234 567 8900',
  online: true,
  color: '#00a884'
};

const CONTACTS = [
  {
    id: 'c1',
    name: 'Alice Johnson',
    initials: 'AJ',
    color: '#e60026',
    status: 'Living life one chat at a time 🌟',
    phone: '+1 555 0101',
    online: true,
    lastSeen: null
  },
  {
    id: 'c2',
    name: 'Bob Martinez',
    initials: 'BM',
    color: '#007bfc',
    status: 'Busy with work 💼',
    phone: '+1 555 0102',
    online: false,
    lastSeen: new Date(Date.now() - 1000 * 60 * 30) // 30 min ago
  },
  {
    id: 'c3',
    name: 'Carol Williams',
    initials: 'CW',
    color: '#9c27b0',
    status: '🎵 Music is life',
    phone: '+1 555 0103',
    online: true,
    lastSeen: null
  },
  {
    id: 'c4',
    name: 'David Chen',
    initials: 'DC',
    color: '#ff6d00',
    status: 'Available',
    phone: '+1 555 0104',
    online: false,
    lastSeen: new Date(Date.now() - 1000 * 60 * 60 * 2) // 2 hours ago
  },
  {
    id: 'c5',
    name: 'Emma Thompson',
    initials: 'ET',
    color: '#00897b',
    status: 'At the gym 💪',
    phone: '+1 555 0105',
    online: true,
    lastSeen: null
  },
  {
    id: 'c6',
    name: 'Frank Wilson',
    initials: 'FW',
    color: '#c62828',
    status: 'Sleeping... do not disturb 😴',
    phone: '+1 555 0106',
    online: false,
    lastSeen: new Date(Date.now() - 1000 * 60 * 60 * 8) // 8 hours ago
  },
  {
    id: 'c7',
    name: 'Grace Lee',
    initials: 'GL',
    color: '#1565c0',
    status: '✈️ Travelling',
    phone: '+1 555 0107',
    online: false,
    lastSeen: new Date(Date.now() - 1000 * 60 * 120)
  },
  {
    id: 'c8',
    name: 'Henry Davis',
    initials: 'HD',
    color: '#2e7d32',
    status: 'Let\'s chat!',
    phone: '+1 555 0108',
    online: true,
    lastSeen: null
  },
  {
    id: 'g1',
    name: 'Team Alpha 🚀',
    initials: 'TA',
    color: '#455a64',
    isGroup: true,
    members: ['c1', 'c2', 'c3', 'me'],
    status: 'Group · 4 members',
    online: false
  },
  {
    id: 'g2',
    name: 'Family Chat ❤️',
    initials: 'FC',
    color: '#ad1457',
    isGroup: true,
    members: ['c4', 'c5', 'c6', 'me'],
    status: 'Group · 4 members',
    online: false
  }
];

const now = Date.now();
const min = 60 * 1000;
const hr = 60 * min;

const MESSAGES = {
  c1: [
    { id: 'm1', from: 'c1', text: 'Hey! How are you doing? 😊', time: new Date(now - 2 * hr), status: 'read' },
    { id: 'm2', from: 'me', text: 'I\'m doing great! Just finished a big project. You?', time: new Date(now - 1.9 * hr), status: 'read' },
    { id: 'm3', from: 'c1', text: 'That\'s awesome! I\'ve been super busy with work lately.', time: new Date(now - 1.8 * hr), status: 'read' },
    { id: 'm4', from: 'me', text: 'Yeah I saw your story. Looks pretty hectic!', time: new Date(now - 1.7 * hr), status: 'read' },
    { id: 'm5', from: 'c1', text: 'Haha yeah 😅 But it\'s all good. Are you free this weekend?', time: new Date(now - 1.6 * hr), status: 'read' },
    { id: 'm6', from: 'me', text: 'I think so! Was thinking of checking out that new café downtown 🍰', time: new Date(now - 30 * min), status: 'read' },
    { id: 'm7', from: 'c1', text: 'Oh that sounds amazing! Count me in 🎉', time: new Date(now - 25 * min), status: 'read' },
    { id: 'm8', from: 'c1', text: 'Can\'t wait! See you then 😄', time: new Date(now - 5 * min), status: 'read' }
  ],
  c2: [
    { id: 'm1', from: 'c2', text: 'Did you check the report I sent?', time: new Date(now - 4 * hr), status: 'read' },
    { id: 'm2', from: 'me', text: 'Yes, looks good! Just a few minor changes needed.', time: new Date(now - 3.5 * hr), status: 'read' },
    { id: 'm3', from: 'c2', text: 'Great, I\'ll fix those. Also the meeting is moved to 3pm.', time: new Date(now - 3 * hr), status: 'read' },
    { id: 'm4', from: 'me', text: 'Got it, thanks for letting me know 👍', time: new Date(now - 2.5 * hr), status: 'read' },
    { id: 'm5', from: 'c2', text: 'No problem. See you then!', time: new Date(now - 35 * min), status: 'read' }
  ],
  c3: [
    { id: 'm1', from: 'c3', text: 'Have you heard this new album? It\'s incredible! 🎶', time: new Date(now - 6 * hr), status: 'read' },
    { id: 'm2', from: 'me', text: 'Not yet! Which one?', time: new Date(now - 5.5 * hr), status: 'read' },
    { id: 'm3', from: 'c3', text: 'The new one from that indie band we talked about!', time: new Date(now - 5 * hr), status: 'read' },
    { id: 'm4', from: 'c3', text: 'You HAVE to listen to it tonight 🎵', time: new Date(now - 45 * min), status: 'read' }
  ],
  c4: [
    { id: 'm1', from: 'me', text: 'Happy birthday David! 🎂🎉', time: new Date(now - 10 * hr), status: 'read' },
    { id: 'm2', from: 'c4', text: 'Thank you so much!! 😊🙏', time: new Date(now - 9 * hr), status: 'read' },
    { id: 'm3', from: 'c4', text: 'Having a small get-together tonight if you\'re free!', time: new Date(now - 9 * hr + 2 * min), status: 'read' },
    { id: 'm4', from: 'me', text: 'Of course! What time?', time: new Date(now - 8 * hr), status: 'read' },
    { id: 'm5', from: 'c4', text: '7pm! See you there 🎈', time: new Date(now - 7 * hr), status: 'read' }
  ],
  c5: [
    { id: 'm1', from: 'c5', text: 'Gym session was so intense today 🏋️', time: new Date(now - 3 * hr), status: 'read' },
    { id: 'm2', from: 'me', text: 'Nice! What\'s your routine?', time: new Date(now - 2.5 * hr), status: 'read' },
    { id: 'm3', from: 'c5', text: 'Full body 3x a week. You should join sometime!', time: new Date(now - 2 * hr), status: 'read' },
    { id: 'm4', from: 'me', text: 'Maybe I will! I need to get back into shape 😅', time: new Date(now - 1 * hr), status: 'read' },
    { id: 'm5', from: 'c5', text: 'Haha let\'s go together Friday! 💪', time: new Date(now - 10 * min), status: 'delivered' }
  ],
  c6: [
    { id: 'm1', from: 'c6', text: 'Yo are you watching the game tonight?', time: new Date(now - 12 * hr), status: 'read' },
    { id: 'm2', from: 'me', text: 'Definitely! It\'s going to be epic 🏆', time: new Date(now - 11.5 * hr), status: 'read' },
    { id: 'm3', from: 'c6', text: 'Come over! I\'m making wings', time: new Date(now - 11 * hr), status: 'read' },
    { id: 'm4', from: 'me', text: 'Say less, I\'m there 😂🍗', time: new Date(now - 10 * hr), status: 'read' }
  ],
  c7: [
    { id: 'm1', from: 'c7', text: 'Just landed in Tokyo! 🗼✈️', time: new Date(now - 24 * hr), status: 'read' },
    { id: 'm2', from: 'me', text: 'No way! I\'m so jealous 😩', time: new Date(now - 23 * hr), status: 'read' },
    { id: 'm3', from: 'c7', text: 'It\'s beautiful here. Will send pics!', time: new Date(now - 22 * hr), status: 'read' },
    { id: 'm4', from: 'c7', text: 'Miss you guys though 🥺', time: new Date(now - 2 * hr), status: 'read' }
  ],
  c8: [
    { id: 'm1', from: 'me', text: 'Hey Henry, got a minute?', time: new Date(now - 15 * min), status: 'read' },
    { id: 'm2', from: 'c8', text: 'Yeah sure, what\'s up?', time: new Date(now - 12 * min), status: 'read' },
    { id: 'm3', from: 'me', text: 'Can you help me understand this code snippet?', time: new Date(now - 10 * min), status: 'read' },
    { id: 'm4', from: 'c8', text: 'Of course! Send it over 👨‍💻', time: new Date(now - 8 * min), status: 'read' },
    { id: 'm5', from: 'me', text: 'Just sent! Thanks man', time: new Date(now - 2 * min), status: 'sent' }
  ],
  g1: [
    { id: 'm1', from: 'c1', text: 'Sprint review is at 10am everyone!', time: new Date(now - 3 * hr), status: 'read' },
    { id: 'm2', from: 'c2', text: 'Got it, I\'ll prepare the slides', time: new Date(now - 2.8 * hr), status: 'read' },
    { id: 'm3', from: 'me', text: 'I\'ll demo the new features', time: new Date(now - 2.5 * hr), status: 'read' },
    { id: 'm4', from: 'c3', text: 'Perfect, see you all then! 🚀', time: new Date(now - 2 * hr), status: 'read' },
    { id: 'm5', from: 'c1', text: 'Don\'t forget to bring your laptops!', time: new Date(now - 1 * hr), status: 'read' },
    { id: 'm6', from: 'c2', text: 'Will do 👍', time: new Date(now - 20 * min), status: 'read' }
  ],
  g2: [
    { id: 'm1', from: 'c4', text: 'Family dinner Sunday? 🍽️', time: new Date(now - 5 * hr), status: 'read' },
    { id: 'm2', from: 'c5', text: 'I\'m in! What time?', time: new Date(now - 4.5 * hr), status: 'read' },
    { id: 'm3', from: 'me', text: 'Sounds great! I can bring dessert 🍰', time: new Date(now - 4 * hr), status: 'read' },
    { id: 'm4', from: 'c6', text: 'I\'ll cook the main course!', time: new Date(now - 3.5 * hr), status: 'read' },
    { id: 'm5', from: 'c4', text: 'Perfect! See everyone at 6pm ❤️', time: new Date(now - 30 * min), status: 'delivered' }
  ]
};

const STATUSES = [
  { id: 'me', user: CURRENT_USER, viewed: true, time: new Date(now - hr), text: 'Enjoying a beautiful day ☀️' },
  { id: 's1', user: CONTACTS[0], viewed: false, time: new Date(now - 2 * hr), text: 'Loving this café! ☕' },
  { id: 's2', user: CONTACTS[2], viewed: false, time: new Date(now - 3 * hr), text: '🎵 New playlist dropped!' },
  { id: 's3', user: CONTACTS[4], viewed: true, time: new Date(now - 4 * hr), text: 'Post-workout feels 💪' },
  { id: 's4', user: CONTACTS[6], viewed: false, time: new Date(now - 5 * hr), text: 'Tokyo is magical ✨' }
];

// Build chat list from contacts + messages
function buildChatList() {
  const chats = [];
  for (const contact of CONTACTS) {
    const msgs = MESSAGES[contact.id] || [];
    const lastMsg = msgs[msgs.length - 1];
    const unread = msgs.filter(m => m.from !== 'me' && m.status !== 'read').length;
    chats.push({ contact, lastMsg, unread });
  }
  // Sort by last message time
  chats.sort((a, b) => {
    const ta = a.lastMsg ? a.lastMsg.time : 0;
    const tb = b.lastMsg ? b.lastMsg.time : 0;
    return tb - ta;
  });
  return chats;
}
