import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme, type House } from '../components/ThemeProvider';
import { api } from '../lib/api';

export type Role = 'STUDENT' | 'TEACHER' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  name: string;
  house: House;
  role: Role;
  points: number;
  avatar?: string | null;
  isTotpEnabled?: boolean;
}

export interface LoginResult {
  requireTotp?: boolean;
  tempToken?: string;
}

interface AuthContextType {
  user: User | null;
  login: (usernameOrEmail: string, password?: string) => Promise<LoginResult>;
  verifyTotp: (tempToken: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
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
      } catch (err) {
        return null;
      }
    },
    retry: false,
    staleTime: Infinity, // don't auto-refetch unnecessarily
  });

  // Sync house theme when user changes
  useEffect(() => {
    if (user && user.house) {
      setHouse(user.house);
    } else if (user === null && !isLoading) {
      setHouse('none');
    }
  }, [user, isLoading, setHouse]);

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

    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    return { requireTotp: false };
  };

  const verifyTotp = async (tempToken: string, code: string): Promise<void> => {
    await api.post('/auth/login/totp', { tempToken, code: code.trim() });
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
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
      value={{ user: user || null, login, verifyTotp, logout, isLoading }}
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
