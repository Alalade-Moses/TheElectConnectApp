import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ChatProvider } from './context/ChatContext.jsx';
import AuthPage from './pages/AuthPage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import { API, Auth } from './api.js';
import SocketClient from './socket.js';

function AppRoutes() {
  const { isLoggedIn, login, currentUser, setCurrentUser } = useAuth();

  useEffect(() => {
    if (!isLoggedIn) return;
    // Verify and refresh user data
    (async () => {
      try {
        const res = await API.getMe();
        const data = await res.json();
        if (data.success) {
          setCurrentUser(data.user);
          Auth.setSession(Auth.getAccessToken(), Auth.getRefreshToken(), data.user);
          SocketClient.connect(Auth.getAccessToken());
        } else {
          Auth.clearSession();
          window.location.reload();
        }
      } catch (_) {}
    })();
  }, [isLoggedIn]);

  return (
    <Routes>
      <Route path="/auth" element={!isLoggedIn ? <AuthPage /> : <Navigate to="/" replace />} />
      <Route path="/*" element={isLoggedIn ? <ChatProvider><ChatPage /></ChatProvider> : <Navigate to="/auth" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
