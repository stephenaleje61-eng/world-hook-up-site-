import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ADMIN_EMAIL, auth, db } from '../lib/firebase';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  isAdmin: boolean;
  adminVerifiedOnServer: boolean;
  verifyingAdmin: boolean;
  loginWithGoogle: () => Promise<FirebaseUser>;
  loginWithEmail: (email: string, password: string) => Promise<FirebaseUser>;
  refreshAuthSession: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminVerifiedOnServer, setAdminVerifiedOnServer] = useState(false);
  const [verifyingAdmin, setVerifyingAdmin] = useState(false);

  const isAdmin = Boolean(
    firebaseUser &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL &&
      firebaseUser.emailVerified &&
      adminVerifiedOnServer
  );

  const syncAdminRegistry = useCallback(async (uid: string) => {
    try {
      const ref = doc(db, 'admins', uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          adminUid: uid,
          label: 'Website Administrator',
          createdAt: serverTimestamp(),
          lastActiveAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          label: 'Website Administrator',
          lastActiveAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking admin registry timestamp sync
    }
  }, []);

  const verifyAdminWithServer = useCallback(
    async (user: FirebaseUser | null): Promise<{ ok: boolean; reason?: string }> => {
      if (!user) {
        setAdminVerifiedOnServer(false);
        setVerifyingAdmin(false);
        return { ok: false, reason: 'No authenticated user session.' };
      }

      if (user.email?.toLowerCase() !== ADMIN_EMAIL) {
        setAdminVerifiedOnServer(false);
        setVerifyingAdmin(false);
        return {
          ok: false,
          reason: 'This account is not authorized to access the administrator dashboard.',
        };
      }

      if (!user.emailVerified) {
        setAdminVerifiedOnServer(false);
        setVerifyingAdmin(false);
        return {
          ok: false,
          reason: 'Your account email address is not verified yet. Please verify your email or sign in with Google.',
        };
      }

      setVerifyingAdmin(true);
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/admin/verify', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          setAdminVerifiedOnServer(true);
          void syncAdminRegistry(user.uid);
          void fetch('/api/admin/claim', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => undefined);
          return { ok: true };
        }
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setAdminVerifiedOnServer(false);
        return {
          ok: false,
          reason: body.error || 'Server administrator verification failed.',
        };
      } catch {
        setAdminVerifiedOnServer(false);
        return {
          ok: false,
          reason: 'Unable to reach server for administrator verification. Please try again.',
        };
      } finally {
        setVerifyingAdmin(false);
      }
    },
    [syncAdminRegistry]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setAdminVerifiedOnServer(false);
        setVerifyingAdmin(false);
        return;
      }
      void verifyAdminWithServer(user);
    });
    return () => unsubscribe();
  }, [verifyAdminWithServer]);

  const loginWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const result = await verifyAdminWithServer(cred.user);
    if (!result.ok) {
      await signOut(auth).catch(() => undefined);
      throw new Error(
        result.reason || 'This account is not authorized to access the administrator console.'
      );
    }
    return cred.user;
  }, [verifyAdminWithServer]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const result = await verifyAdminWithServer(cred.user);
      if (!result.ok) {
        await signOut(auth).catch(() => undefined);
        throw new Error(
          result.reason || 'This account is not authorized to access the administrator console.'
        );
      }
      return cred.user;
    },
    [verifyAdminWithServer]
  );

  const refreshAuthSession = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const updatedUser = auth.currentUser;
    setFirebaseUser(updatedUser);
    return (await verifyAdminWithServer(updatedUser)).ok;
  }, [verifyAdminWithServer]);

  const logout = useCallback(async () => {
    setAdminVerifiedOnServer(false);
    await signOut(auth);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        authReady,
        isAdmin,
        adminVerifiedOnServer,
        verifyingAdmin,
        loginWithGoogle,
        loginWithEmail,
        refreshAuthSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
