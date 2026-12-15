import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthRecord } from 'pocketbase';
import { pb } from '../lib/pb';

interface AuthContextValue {
  user: AuthRecord | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthRecord | null>(() => pb.authStore.record);

  useEffect(() => {
    const unsubscribe = pb.authStore.onChange((_token, record) => {
      setUser(record);
    });
    return () => unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    await pb.collection('users').authWithPassword(email.trim(), password);
  };

  const register = async (email: string, password: string, name: string) => {
    await pb.collection('users').create({
      email: email.trim(),
      password,
      passwordConfirm: password,
      name: name.trim(),
    });
    await pb.collection('users').authWithPassword(email.trim(), password);
  };

  const logout = () => {
    pb.authStore.clear();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user && pb.authStore.isValid),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
