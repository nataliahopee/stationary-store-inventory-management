// resources/js/auth.jsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import { fetchCurrentUser as apiFetchCurrentUser } from './services/user';
import { fetchUser as apiFetchUser } from './services/auth';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // load user on mount - prefer user endpoint from user service (they both call /api/user)
  useEffect(() => {
    (async () => {
      try {
        // try to get fresh user from backend
        const serverUser = await apiFetchCurrentUser();
        setUser(serverUser);
        localStorage.setItem('user', JSON.stringify(serverUser));
      } catch (e) {
        // fallback to localStorage if exists
        const raw = localStorage.getItem('user');
        if (raw) {
          try { setUser(JSON.parse(raw)); } catch { setUser(null); }
        } else {
          setUser(null);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function refreshUser() {
    try {
      const serverUser = await apiFetchCurrentUser();
      setUser(serverUser);
      localStorage.setItem('user', JSON.stringify(serverUser));
      return serverUser;
    } catch (e) {
      setUser(null);
      localStorage.removeItem('user');
      throw e;
    }
  }

  function loginLocal(userObj) {
    localStorage.setItem('user', JSON.stringify(userObj));
    setUser(userObj);
  }

  function logoutLocal() {
    localStorage.removeItem('user');
    setUser(null);
  }

  function hasRole(roles) {
    if (!user) return false;
    if (Array.isArray(roles)) return roles.includes(user.role);
    return user.role === roles;
  }

  return (
    <AuthContext.Provider value={{
      user,
      setUser,
      login: loginLocal,
      logout: logoutLocal,
      hasRole,
      loading,
      refreshUser
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
