import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleProvider, isUserAdmin, ADMIN_EMAIL } from '../firebase.ts';
import { isAdminPreviewHost } from '../config/adminConfig.ts';

const EDIT_MODE_STORAGE_KEY = 'portfolio_admin_edit_mode';

function readStoredEditMode(): boolean {
  try {
    const raw = localStorage.getItem(EDIT_MODE_STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdminHost: boolean;
  isAdmin: boolean;
  editMode: boolean;
  setEditMode: (enabled: boolean) => void;
  toggleEditMode: () => void;
  authError: string | null;
  isSigningIn: boolean;
  signInWithGoogle: () => Promise<boolean>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authReady: false,
  isAdminHost: false,
  isAdmin: false,
  editMode: false,
  setEditMode: () => {},
  toggleEditMode: () => {},
  authError: null,
  isSigningIn: false,
  signInWithGoogle: async () => false,
  signOut: async () => {},
  clearAuthError: () => {},
});

function formatAuthError(err: unknown): string {
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const msg = err instanceof Error ? err.message : String(err);

  if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
    return 'Google sign-in popup was closed before finishing. Please try again.';
  }
  if (code === 'auth/cancelled-popup-request' || msg.includes('cancelled-popup-request')) {
    return 'A previous sign-in popup was cancelled. Click "Continue with Google" to try again.';
  }
  if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
    return `Popups appear to be blocked in this browser or preview frame. Allow popups for "${host}" or open the app URL in a new browser tab, then click "Continue with Google" again.`;
  }
  if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
    return `This domain ("${host}") is not authorized in Firebase Authentication. Fix: Open Firebase Console → Project "hypnagogic-cortex-1n50x" → Authentication → Settings → Authorized domains → Add domain → paste "${host}".`;
  }
  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'Google Sign-In is disabled in Firebase Console. Fix: Open Authentication → Sign-in method → enable Google and click Save.';
  }
  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    return 'Network error while contacting Firebase Authentication. Check your connection and try again.';
  }
  return msg || 'Unable to complete Google sign-in.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAdminHost] = useState<boolean>(() => isAdminPreviewHost());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(() => !isAdminPreviewHost());
  const [editModePref, setEditModePref] = useState<boolean>(() => readStoredEditMode());
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    // Outside the private AI Studio preview hostname, never activate admin sessions
    // but mark authReady immediately so published Firestore content loads publicly.
    if (!isAdminHost) {
      setUser(null);
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser && !isUserAdmin(nextUser)) {
        // Strictly reject any account other than the sole verified administrator
        const attemptedEmail = nextUser.email || 'unknown account';
        await firebaseSignOut(auth).catch(() => {});
        setUser(null);
        setAuthError(
          `Access denied for ${attemptedEmail}. Only verified ${ADMIN_EMAIL} is authorized to administer this portfolio.`
        );
      } else {
        setUser(nextUser);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, [isAdminHost]);

  const setEditMode = useCallback((enabled: boolean) => {
    if (!isAdminHost) return;
    setEditModePref(enabled);
    try {
      localStorage.setItem(EDIT_MODE_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage write errors
    }
  }, [isAdminHost]);

  const toggleEditMode = useCallback(() => {
    if (!isAdminHost) return;
    setEditModePref((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(EDIT_MODE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, [isAdminHost]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    if (!isAdminHost) {
      return false;
    }
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (!isUserAdmin(result.user)) {
        const attemptedEmail = result.user.email || 'this account';
        await firebaseSignOut(auth).catch(() => {});
        setUser(null);
        setAuthError(
          `Access denied for ${attemptedEmail}. Only verified ${ADMIN_EMAIL} is authorized.`
        );
        return false;
      }
      setUser(result.user);
      // Enable Edit mode automatically upon fresh admin sign-in so controls are immediately visible
      setEditMode(true);
      return true;
    } catch (err: unknown) {
      setAuthError(formatAuthError(err));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, [isAdminHost, setEditMode]);

  const signOut = useCallback(async () => {
    setAuthError(null);
    try {
      await firebaseSignOut(auth);
      setUser(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign out.');
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const isAdmin = isAdminHost && authReady && isUserAdmin(user);
  // Edit mode can NEVER be active outside the preview host or for visitors/unverified accounts
  const editMode = isAdminHost && isAdmin && editModePref;

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdminHost,
        isAdmin,
        editMode,
        setEditMode,
        toggleEditMode,
        authError,
        isSigningIn,
        signInWithGoogle,
        signOut,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
