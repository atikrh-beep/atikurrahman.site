import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  getDocFromServer,
  onSnapshot,
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  User,
} from 'firebase/auth';
import {
  getStorage,
  ref,
  uploadString,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase App
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize Firestore with explicit database ID
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

// Structured Error Handling per Firebase Integration Specification
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function extractFriendlyFirebaseError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) {
      if (parsed.error.includes('Quota exceeded')) {
        return 'Firestore daily free-tier quota exceeded. Quota resets at midnight Pacific.';
      }
      if (parsed.error.includes('permission-denied') || parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied by Firebase Security Rules. Sign in at /admin with the verified administrator account.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  if (raw.includes('Quota exceeded')) {
    return 'Firestore daily free-tier quota exceeded. Quota resets at midnight Pacific.';
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'Permission denied by Firebase Security Rules.';
  }
  if (raw.includes('storage/unauthorized')) {
    return 'Upload denied by Firebase Storage rules. Verify Storage rules and signed-in admin account.';
  }
  if (raw.includes('storage/object-not-found')) {
    return 'File was not found in Firebase Storage.';
  }
  return raw || 'An unexpected Firebase error occurred.';
}

// Test Firestore connection on boot
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

// Initialize Firebase Cloud Storage
export const storage = getStorage(app, firebaseConfig.storageBucket);

// Initialize Firebase Authentication
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

// Sole authorized administrator account (mirrored verbatim in firestore.rules and storage.rules)
export const ADMIN_EMAIL = 'www.atik9909@gmail.com';

export const isUserAdmin = (user: User | null): boolean => {
  if (!user || !user.email || !user.emailVerified) return false;
  return user.email.toLowerCase().trim() === ADMIN_EMAIL;
};

// Global Cloud Portfolio Profile Schema
export interface CloudProfileContent {
  photoUrl: string | null;
  storagePath?: string | null;
  storageType?: 'cloud_storage' | 'firestore_doc';
  updatedAt: number;
  updatedBy?: string;
}

const PROFILE_DOC_PATH = 'portfolio_content';
const PROFILE_DOC_ID = 'profile';
const LOCAL_CACHE_KEY = 'portfolio_cached_profile_photo';

/**
 * Publicly fetches latest profile photo from Firestore cloud database.
 */
export async function getPublicProfilePhoto(): Promise<string | null> {
  try {
    const cached = localStorage.getItem(LOCAL_CACHE_KEY);
    if (cached) return cached;
  } catch {
    // Ignore storage access errors
  }

  try {
    const docRef = doc(db, PROFILE_DOC_PATH, PROFILE_DOC_ID);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as CloudProfileContent;
      if (data.photoUrl) {
        try {
          localStorage.setItem(LOCAL_CACHE_KEY, data.photoUrl);
        } catch {
          // Ignore storage quota errors
        }
        return data.photoUrl;
      }
    }
  } catch (err) {
    console.error('Failed to fetch public profile photo from Firestore:', err);
  }
  return null;
}

/**
 * Subscribes to real-time updates for the public profile photo from Firestore.
 */
export function subscribeToPublicProfilePhoto(callback: (url: string | null) => void): () => void {
  const docRef = doc(db, PROFILE_DOC_PATH, PROFILE_DOC_ID);
  return onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as CloudProfileContent;
        const url = data.photoUrl || null;
        if (url) {
          try {
            localStorage.setItem(LOCAL_CACHE_KEY, url);
          } catch {
            // Ignore cache errors
          }
        } else {
          try {
            localStorage.removeItem(LOCAL_CACHE_KEY);
          } catch {
            // Ignore cache errors
          }
        }
        callback(url);
      } else {
        callback(null);
      }
    },
    (err) => {
      console.warn('Real-time profile listener notice:', err);
    }
  );
}

/**
 * Saves profile photo to Firebase Cloud (Storage + Firestore metadata).
 * Requires verified admin authentication enforced by Security Rules.
 */
export async function uploadAndSavePhoto(
  dataUrl: string,
  user?: User | null
): Promise<{ photoUrl: string; storageType: 'cloud_storage' | 'firestore_doc' }> {
  if (!user || !isUserAdmin(user)) {
    throw new Error('Only the verified administrator can update the profile photo.');
  }

  let finalPhotoUrl = dataUrl;
  let storageType: 'cloud_storage' | 'firestore_doc' = 'firestore_doc';
  let storagePath: string | undefined;

  try {
    const storageRef = ref(storage, `profile/photo_${Date.now()}.jpg`);
    const uploadPromise = uploadString(storageRef, dataUrl, 'data_url');
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Storage timeout')), 4000)
    );
    await Promise.race([uploadPromise, timeoutPromise]);
    finalPhotoUrl = await getDownloadURL(storageRef);
    storageType = 'cloud_storage';
    storagePath = storageRef.fullPath;
  } catch {
    storageType = 'firestore_doc';
    finalPhotoUrl = dataUrl;
  }

  const docPath = `${PROFILE_DOC_PATH}/${PROFILE_DOC_ID}`;
  const docRef = doc(db, PROFILE_DOC_PATH, PROFILE_DOC_ID);
  const payload: CloudProfileContent = {
    photoUrl: finalPhotoUrl,
    storageType,
    ...(storagePath ? { storagePath } : {}),
    updatedAt: Date.now(),
    updatedBy: user.email || ADMIN_EMAIL,
  };

  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }

  try {
    localStorage.setItem(LOCAL_CACHE_KEY, finalPhotoUrl);
  } catch {
    // Ignore cache errors
  }

  return { photoUrl: finalPhotoUrl, storageType };
}

/**
 * Removes photo from persistent cloud database and storage.
 */
export async function removePublicProfilePhoto(user?: User | null): Promise<void> {
  if (!user || !isUserAdmin(user)) {
    throw new Error('Only the verified administrator can remove the profile photo.');
  }

  try {
    localStorage.removeItem(LOCAL_CACHE_KEY);
  } catch {
    // Ignore cache errors
  }

  const docPath = `${PROFILE_DOC_PATH}/${PROFILE_DOC_ID}`;
  const docRef = doc(db, PROFILE_DOC_PATH, PROFILE_DOC_ID);

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as CloudProfileContent;
      if (data.storagePath) {
        const storageRef = ref(storage, data.storagePath);
        await deleteObject(storageRef).catch(() => {});
      }
    }
  } catch {
    // Continue reset
  }

  try {
    await setDoc(
      docRef,
      {
        photoUrl: null,
        storagePath: null,
        updatedAt: Date.now(),
        updatedBy: user.email || ADMIN_EMAIL,
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}
