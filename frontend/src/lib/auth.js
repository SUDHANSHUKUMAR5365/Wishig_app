import { createContext, useContext, useState, useEffect, useLayoutEffect } from 'react';
import axios from 'axios';
import { getNativeFCMToken } from '@/lib/fcm';
import { isCurrentSessionUnauthorized } from '@/lib/authSession';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const AuthContext = createContext(null);

// Fetch with automatic retry on network failure / 5xx (up to 3 attempts)
async function fetchWithRetry(url, options = {}, attempts = 3) {
  for (let i = 0; i < attempts; i++) {
    const controller = new AbortController();
    let tid;
    try {
      tid = setTimeout(() => controller.abort(), 20000); // 20 s timeout
      const res = await fetch(url, { ...options, signal: controller.signal });
      if (res.ok || res.status < 500) return res; // don't retry 4xx
    } catch {
      if (i === attempts - 1) throw new Error('Network error');
    } finally { clearTimeout(tid); }
    await new Promise(r => setTimeout(r, 1500 * (i + 1))); // backoff
  }
}

const registerFcmToken = async (jwt) => {
  try {
    const token = await getNativeFCMToken();
    if (!token) return;
    await fetch(`${API}/notifications/register-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ token }),
    });
  } catch {}
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  });
  const [token, setToken] = useState(() => localStorage.getItem('token'));

  useLayoutEffect(() => {
    const interceptor = axios.interceptors.response.use(response => response, error => {
      const currentToken = localStorage.getItem('token');
      if (isCurrentSessionUnauthorized(error, currentToken)) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setToken(null);
        setUser(null);
      }
      return Promise.reject(error);
    });
    return () => axios.interceptors.response.eject(interceptor);
  }, []);

  // On startup: refresh user profile from backend to pick up premium/vip changes
  useEffect(() => {
    const jwt = localStorage.getItem('token');
    if (!jwt) return;
    fetchWithRetry(`${API}/auth/me`, { headers: { Authorization: `Bearer ${jwt}` } })
      .then(r => {
        if (r?.status === 401 && jwt === localStorage.getItem('token')) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setToken(null);
          setUser(null);
        }
        return r?.ok ? r.json() : null;
      })
      .then(data => {
        if (!data || jwt !== localStorage.getItem('token')) return;
        setUser(prev => {
          const merged = { ...(prev || {}), ...data };
          localStorage.setItem('user', JSON.stringify(merged));
          return merged;
        });
      })
      .catch(() => {});
    registerFcmToken(jwt);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = (newToken, newUser) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    registerFcmToken(newToken);
  };

  const updateUser = (updatedUser) => {
    // Always read current stored user to avoid merging into stale state
    const current = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
    const merged = { ...current, ...updatedUser };
    localStorage.setItem('user', JSON.stringify(merged));
    setUser(merged);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      login,
      logout,
      updateUser,
      isAdmin: user?.role === 'admin',
      isPremium: user?.premium_active === true,
      isVip: user?.vip_friend === true,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
