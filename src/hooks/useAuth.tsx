import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleAuthProvider } from '../services/firebase';
import { checkIsAdminInDb, ensureUserProfile } from '../services/gardenRepository';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  authError: string | null;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  isAdmin: false,
  signInWithGoogle: async () => {},
  logout: async () => {},
  authError: null,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      const isBootstrapped =
        Boolean(nextUser.emailVerified) && nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
      let adminFlag = isBootstrapped;
      if (!adminFlag && nextUser.emailVerified) {
        adminFlag = await checkIsAdminInDb(nextUser.uid);
      }
      setIsAdmin(adminFlag);

      if (nextUser.emailVerified && nextUser.email) {
        try {
          await ensureUserProfile(nextUser.uid, nextUser.email, isBootstrapped);
        } catch (err) {
          console.error('Failed to sync profile:', err);
        }
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed');
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        signInWithGoogle,
        logout,
        authError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
