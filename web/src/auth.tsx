import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { api, refreshSession, type User } from './api';

type Session =
  | { status: 'loading'; user: null }
  | { status: 'signed-out'; user: null }
  | { status: 'signed-in'; user: User };

interface Auth {
  session: Session;
  logIn: (email: string, password: string) => Promise<void>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

let restoring: Promise<User | null> | null = null;

/** Picks up the session from the refresh cookie, once per page load. */
function restoreSession() {
  restoring ??= (async () => {
    if (!(await refreshSession())) return null;
    try {
      return await api.me();
    } catch {
      return null;
    }
  })();
  return restoring;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: 'loading', user: null });

  useEffect(() => {
    let active = true;
    void restoreSession().then((user) => {
      if (!active) return;
      setSession(user ? { status: 'signed-in', user } : { status: 'signed-out', user: null });
    });
    return () => {
      active = false;
    };
  }, []);

  const auth: Auth = {
    session,
    async logIn(email, password) {
      await api.login(email, password);
      setSession({ status: 'signed-in', user: await api.me() });
    },
    async logOut() {
      await api.logout().catch(() => undefined);
      setSession({ status: 'signed-out', user: null });
    },
  };

  return <AuthContext value={auth}>{children}</AuthContext>;
}

export function useAuth() {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth needs an AuthProvider');
  return auth;
}

/** The first letter of a name, skipping a "Dr." title. */
export const initialOf = (name: string) =>
  name
    .replace(/^Dr\.?\s+/i, '')
    .charAt(0)
    .toUpperCase();

/** "Dr. Sara Kareem" → "Dr. Sara"; "Medvia events team" stays as it is. */
export const shortName = (name: string) =>
  /^Dr\.?\s/i.test(name) ? name.split(' ').slice(0, 2).join(' ') : name;
