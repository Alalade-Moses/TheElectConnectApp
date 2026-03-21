import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useChat } from '../context/ChatContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import ChatWindow from '../components/ChatWindow.jsx';
import InfoPanel from '../components/InfoPanel.jsx';
import Toast from '../components/Toast.jsx';
import CallOverlay from '../components/CallOverlay.jsx';
import NewChatModal from '../components/Modals/NewChatModal.jsx';
import NewGroupModal from '../components/Modals/NewGroupModal.jsx';
import ProfileModal from '../components/Modals/ProfileModal.jsx';
import StatusUploadModal from '../components/Modals/StatusUploadModal.jsx';
import { API } from '../api.js';
import SocketClient from '../socket.js';

export default function ChatPage() {
  const { currentUser } = useAuth();
  const { chats, loadChats, currentChatId, toast } = useChat();
  const [showInfoPanel, setShowInfoPanel] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showStatusUpload, setShowStatusUpload] = useState(false);
  const [deferredInstall, setDeferredInstall] = useState(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const isMobile = () => window.innerWidth <= 900;

  // Load initial chats
  useEffect(() => { loadChats(); }, []);

  // Install banner
  useEffect(() => {
    const handler = (e) => { e.preventDefault(); setDeferredInstall(e); setShowInstallBanner(true); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    const { outcome } = await deferredInstall.userChoice;
    if (outcome === 'accepted') { setShowInstallBanner(false); setDeferredInstall(null); }
  };

  // All modals state passed as props
  const modals = { showNewChat, setShowNewChat, showNewGroup, setShowNewGroup, showProfile, setShowProfile, showStatusUpload, setShowStatusUpload };

  return (
    <div className="app-shell">
      <Sidebar
        isMobileHidden={isMobile() && !!currentChatId}
        onNewChat={() => setShowNewChat(true)}
        onNewGroup={() => setShowNewGroup(true)}
        onProfile={() => setShowProfile(true)}
        onStatusUpload={() => setShowStatusUpload(true)}
      />

      <div className="main-chat" style={{ display: (isMobile() && !currentChatId) ? 'none' : 'flex' }}>
        <ChatWindow
          onInfoPanel={() => setShowInfoPanel(p => !p)}
          onBack={() => { /* Handled in Sidebar logic */ }}
        />
      </div>

      <InfoPanel open={showInfoPanel} onClose={() => setShowInfoPanel(false)} />

      {/* Toast */}
      <Toast message={toast} />

      {/* Modals */}
      {showNewChat && <NewChatModal onClose={() => setShowNewChat(false)} />}
      {showNewGroup && <NewGroupModal onClose={() => setShowNewGroup(false)} />}
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
      {showStatusUpload && <StatusUploadModal onClose={() => setShowStatusUpload(false)} />}

      {/* Install Banner */}
      {showInstallBanner && (
        <div className="install-banner visible">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 26 }}>⚡</span>
            <div><strong>Install TheElect Connect</strong><br /><span style={{ fontSize: 12, opacity: 0.8 }}>Fast, offline-ready messaging</span></div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-dismiss" onClick={() => setShowInstallBanner(false)}>Not now</button>
            <button className="btn-install" onClick={handleInstall}>Install</button>
          </div>
        </div>
      )}

      <CallOverlay />
    </div>
  );
}
