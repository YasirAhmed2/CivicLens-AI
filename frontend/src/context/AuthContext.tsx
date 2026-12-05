import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { civicApi } from '../services/api';
import type { AuthUser } from '../types/civic';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (params: {
    email: string;
    password: string;
    remember_me?: boolean;
  }) => Promise<AuthUser>;
  register: (params: {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await civicApi.getCurrentUser();
      setUser(res.user);
      return res.user;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    civicApi
      .getCurrentUser()
      .then((res) => {
        if (active) setUser(res.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (params: {
      email: string;
      password: string;
      remember_me?: boolean;
    }): Promise<AuthUser> => {
      const res = await civicApi.login(params);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const register = useCallback(
    async (params: {
      full_name: string;
      email: string;
      password: string;
      confirm_password: string;
    }): Promise<AuthUser> => {
      const res = await civicApi.register(params);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await civicApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
