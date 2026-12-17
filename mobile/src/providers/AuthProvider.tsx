import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadSession, onSessionChange, signOut, type Session } from '@/lib/auth';

type AuthState = {
  session: Session | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadSession().then((saved) => {
      setSession(saved);
      setIsLoading(false);
    });
    return onSessionChange((nextSession) => {
      setSession((previous) => {
        // A different (or no) user means cached data belongs to someone else.
        if (previous?.user.id !== nextSession?.user.id) queryClient.clear();
        return nextSession;
      });
    });
  }, [queryClient]);

  const value = useMemo<AuthState>(() => ({ session, isLoading, signOut }), [session, isLoading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
