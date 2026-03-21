import React, { createContext, useContext, useState, useCallback } from 'react';
import { Auth, API } from '../api.js';
import SocketClient from '../socket.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(Auth.getUser());
  const [isLoggedIn, setIsLoggedIn] = useState(Auth.isLoggedIn());

  const login = useCallback((accessToken, refreshToken, user) => {
    Auth.setSession(accessToken, refreshToken, user);
    setCurrentUser(user);
    setIsLoggedIn(true);
  }, []);

  const logout = useCallback(async () => {
    try { await API.logout({ refreshToken: Auth.getRefreshToken() }); } catch (_) {}
    SocketClient.disconnect();
    Auth.clearSession();
    setCurrentUser(null);
    setIsLoggedIn(false);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await API.getMe();
      const data = await res.json();
      if (data.success) {
        setCurrentUser(data.user);
        Auth.setSession(Auth.getAccessToken(), Auth.getRefreshToken(), data.user);
        return data.user;
      }
    } catch (_) {}
    return null;
  }, []);

  return (
    <AuthContext.Provider value={{ currentUser, setCurrentUser, isLoggedIn, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}
