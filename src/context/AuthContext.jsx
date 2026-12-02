import { createContext, useContext, useState } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authService.getSession());
  const [authMode, setAuthMode] = useState(() => authService.getAuthMode());

  const login = async (credentials) => {
    const result = await authService.login(credentials);
    setUser(result.user);
    setAuthMode(result.mode);
    return result;
  };

  const register = async (payload) => {
    const created = await authService.register(payload);
    setUser(created);
    setAuthMode('backend');
    return created;
  };

  const logout = () => {
    authService.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, authMode, isAuthenticated: Boolean(user), login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
