import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth';
import { getToken, setToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => getToken());
  const [user, setUser] = useState(null);
  // True while we verify an existing token on first load.
  const [initializing, setInitializing] = useState(() => Boolean(getToken()));

  const saveSession = useCallback(({ token: newToken, user: newUser }) => {
    setToken(newToken);
    setTokenState(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setTokenState(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (!token || user) {
      setInitializing(false);
      return;
    }
    let cancelled = false;
    authApi
      .fetchMe()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        if (!cancelled) logout();
      })
      .finally(() => {
        if (!cancelled) setInitializing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, user, logout]);

  const login = useCallback(
    async (credentials) => saveSession(await authApi.login(credentials)),
    [saveSession]
  );

  const register = useCallback(
    async (details) => saveSession(await authApi.register(details)),
    [saveSession]
  );

  const value = useMemo(
    () => ({ user, token, initializing, isAuthenticated: Boolean(token && user), login, register, logout }),
    [user, token, initializing, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
