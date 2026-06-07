import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@/types';
import { useDb } from '@/data/store';
import { permissionsFor, type ModuleKey, type Permissions } from './roles';

const SESSION_KEY = 'mockdental.session.user';

interface AuthContextValue {
  currentUser: User | null;
  permissions: Permissions;
  login: (userId: string) => void;
  logout: () => void;
  can: (module: ModuleKey) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [userId, setUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  });

  const currentUser = useMemo(
    () => db.users.find((u) => u.id === userId) ?? null,
    [db.users, userId],
  );

  const login = useCallback((id: string) => {
    setUserId(id);
    try {
      localStorage.setItem(SESSION_KEY, id);
    } catch {
      /* ignore */
    }
  }, []);

  const logout = useCallback(() => {
    setUserId(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  // If the stored user no longer exists (e.g. after a restore), clear it.
  useEffect(() => {
    if (userId && !currentUser) logout();
  }, [userId, currentUser, logout]);

  const permissions = currentUser
    ? permissionsFor(currentUser.role)
    : permissionsFor('frontdesk');

  const can = useCallback(
    (module: ModuleKey) => permissions.modules.includes(module),
    [permissions],
  );

  return (
    <AuthContext.Provider value={{ currentUser, permissions, login, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
