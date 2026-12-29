import { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/auth.service.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = async () => {
    try {
      const res = await authApi.me();
      setUser(res.data.user);
      return res.data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refreshMe(); }, []);

  const login = async (payload) => {
    const res = await authApi.login(payload);
    setUser(res.data.user);
    return res;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    setUser(res.data.user);
    return res;
  };

  const logout = async () => {
    await authApi.logout().catch(() => {});
    setUser(null);
  };

  const value = { user, loading, isAuthed: !!user, isAdmin: user?.role === 'admin', login, register, logout, refreshMe, setUser };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
