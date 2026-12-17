import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('ecotrack_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('ecotrack_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('ecotrack_token')));

  const persistSession = (nextToken, nextUser) => {
    localStorage.setItem('ecotrack_token', nextToken);
    localStorage.setItem('ecotrack_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  const clearSession = useCallback(() => {
    localStorage.removeItem('ecotrack_token');
    localStorage.removeItem('ecotrack_user');
    setToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!localStorage.getItem('ecotrack_token')) {
      setLoading(false);
      return null;
    }
    try {
      const res = await authService.getMe();
      setUser(res.user);
      localStorage.setItem('ecotrack_user', JSON.stringify(res.user));
      return res.user;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (credentials) => {
    const res = await authService.login(credentials);
    persistSession(res.token, res.user);
    return res.user;
  };

  const register = async (payload) => {
    const res = await authService.register(payload);
    persistSession(res.token, res.user);
    return res.user;
  };

  const updateProfile = async (payload) => {
    const res = await authService.updateProfile(payload);
    setUser(res.user);
    localStorage.setItem('ecotrack_user', JSON.stringify(res.user));
    return res.user;
  };

  const logout = () => {
    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext must be used inside AuthProvider');
  return ctx;
};
