import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getMeApi, loginApi, logoutApi } from '../api/authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('workflowx_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('workflowx_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('workflowx_token')));

  const clearSession = useCallback(() => {
    localStorage.removeItem('workflowx_token');
    localStorage.removeItem('workflowx_user');
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem('workflowx_token');
    if (!storedToken) {
      setLoading(false);
      return null;
    }
    try {
      const freshUser = await getMeApi();
      setUser(freshUser);
      localStorage.setItem('workflowx_user', JSON.stringify(freshUser));
      return freshUser;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('workflowx:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('workflowx:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = useCallback(async (email, password) => {
    const result = await loginApi({ email, password });
    localStorage.setItem('workflowx_token', result.token);
    localStorage.setItem('workflowx_user', JSON.stringify(result.user));
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem('workflowx_token')) {
        await logoutApi();
      }
    } catch {
      // Ignore network errors during client logout cleanup
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

