import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  STAFF_DASHBOARD_PERMISSIONS,
  type Permission,
  type Role as SharedRole,
} from 'shared';
import { useTheme, type House } from '../components/ThemeProvider';
import { api } from '../lib/api';

export type Role = SharedRole;

export interface User {
  id: string;
  email: string;
  name: string;
  house: House;
  role: Role;
  points: number;
  avatar?: string | null;
  isTotpEnabled?: boolean;
  permissions?: Permission[];
}

export interface LoginResult {
  requireTotp?: boolean;
  tempToken?: string;
  user?: User | null;
}

interface AuthContextType {
  user: User | null;
  login: (usernameOrEmail: string, password?: string) => Promise<LoginResult>;
  verifyTotp: (tempToken: string, code: string) => Promise<User | null>;
  logout: () => Promise<void>;
  hasPermission: (permission: Permission) => boolean;
  canAccessAdminConsole: boolean;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { setHouse } = useTheme();

  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        const { data } = await api.get('/auth/me');
        return data;
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60_000, // refresh permissions smoothly without spamming
  });

  // Sync house theme when user changes (IAM stays neutral console theme)
  useEffect(() => {
    if (user && user.role === 'IAM') {
      setHouse('none');
    } else if (user && user.house) {
      setHouse(user.house);
    } else if (user === null && !isLoading) {
      setHouse('none');
    }
  }, [user, isLoading, setHouse]);

  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      if (!user) return false;
      if (user.role === 'IAM') return true;
      return Boolean(user.permissions?.includes(permission));
    },
    [user],
  );

  const canAccessAdminConsole = useMemo(() => {
    if (!user) return false;
    if (user.role === 'IAM') return true;
    const perms = user.permissions ?? [];
    return STAFF_DASHBOARD_PERMISSIONS.some((p) => perms.includes(p));
  }, [user]);

  const login = async (
    usernameOrEmail: string,
    password?: string,
  ): Promise<LoginResult> => {
    const trimmed = usernameOrEmail.trim();
    const { data } = await api.post('/auth/login', {
      username: trimmed,
      ...(trimmed.includes('@') ? { email: trimmed } : {}),
      password,
    });

    if (data?.requireTotp && typeof data.tempToken === 'string') {
      return { requireTotp: true, tempToken: data.tempToken };
    }

    const nextUser = await queryClient.fetchQuery<User | null>({
      queryKey: ['auth', 'me'],
      queryFn: async () => {
        try {
          const { data: me } = await api.get('/auth/me');
          return me;
        } catch {
          return null;
        }
      },
      staleTime: 0,
    });
    return { requireTotp: false, user: nextUser };
  };

  const verifyTotp = async (tempToken: string, code: string): Promise<User | null> => {
    await api.post('/auth/login/totp', { tempToken, code: code.trim() });
    return queryClient.fetchQuery<User | null>({
      queryKey: ['auth', 'me'],
      queryFn: async () => {
        try {
          const { data: me } = await api.get('/auth/me');
          return me;
        } catch {
          return null;
        }
      },
      staleTime: 0,
    });
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (err) {
      console.error('Logout failed', err);
    } finally {
      queryClient.setQueryData(['auth', 'me'], null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user: user || null,
        login,
        verifyTotp,
        logout,
        hasPermission,
        canAccessAdminConsole,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
