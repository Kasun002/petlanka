import { createContext, useContext, useState } from 'react';
import type { AuthenticatedUser, UserProfileDto } from '@petlanka/types';

interface AuthCtx {
  user: AuthenticatedUser | null;
  profile: UserProfileDto | null;
  setAuth: (user: AuthenticatedUser, tokens: { accessToken: string; refreshToken: string }) => void;
  setProfile: (profile: UserProfileDto | null) => void;
  clearAuth: () => void;
}

export const AuthContext = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [user, setUser] = useState<AuthenticatedUser | null>(() => {
    const raw = localStorage.getItem('user');
    return raw ? (JSON.parse(raw) as AuthenticatedUser) : null;
  });
  const [profile, setProfile] = useState<UserProfileDto | null>(null);

  const setAuth = (u: AuthenticatedUser, tokens: { accessToken: string; refreshToken: string }) => {
    localStorage.setItem('accessToken', tokens.accessToken);
    localStorage.setItem('refreshToken', tokens.refreshToken);
    localStorage.setItem('user', JSON.stringify(u));
    setUser(u);
  };

  const clearAuth = () => {
    ['accessToken', 'refreshToken', 'user'].forEach((k) => localStorage.removeItem(k));
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, profile, setAuth, setProfile, clearAuth }}>{children}</AuthContext.Provider>
  );
}
