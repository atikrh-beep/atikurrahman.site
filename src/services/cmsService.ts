import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Unsubscribe,
} from 'firebase/firestore';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import {
  db,
  storage,
  auth,
  isUserAdmin,
  OperationType,
  handleFirestoreError,
} from '../firebase.ts';
import {
  NoteRecord,
  RoboticsProjectRecord,
  AchievementRecord,
  ResumeRecord,
  PublishStatus,
} from '../types/cms.ts';
import { toMillis, slugify, sanitizeUrl } from '../utils/urlSafety.ts';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

function requireVerifiedAdmin() {
  const user = auth.currentUser;
  if (!user || !isUserAdmin(user)) {
    throw new Error('Administrator authentication is required. Please sign in at /admin.');
  }
  return user;
}

function cleanFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 120) || 'file';
}

// Removes undefined values recursively so Firestore never throws on undefined fields
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

// ---- Storage Uploads ----

export async function compressImageFile(file: File, maxDim = 1600, quality = 0.86): Promise<Blob | File> {
  if (file.type === 'image/gif' || file.size < 250 * 1024) {
    return file;
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            resolve(blob && blob.size < file.size ? blob : file);
          },
          file.type === 'image/png' ? 'image/png' : 'image/webp',
          quality
        );
      };
      img.onerror = () => resolve(file);
      img.src = String(e.target?.result || '');
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

export async function uploadAssetFile(
  folderPath: string,
  file: File,
  kind: 'image' | 'pdf',
  onProgress?: (pct: number) => void
): Promise<{ url: string; storagePath: string; fileName: string; fileSize: number }> {
  requireVerifiedAdmin();

  if (kind === 'image') {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      throw new Error('Only JPEG, PNG, WebP, or GIF image files are allowed.');
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error('Image size must be 5 MB or smaller.');
    }
  } else {
    if (file.type !== 'application/pdf') {
      throw new Error('Only PDF files (.pdf) are allowed.');
    }
    if (file.size > MAX_PDF_BYTES) {
      throw new Error('PDF file size must be 10 MB or smaller.');
    }
  }

  const processed = kind === 'image' ? await compressImageFile(file) : file;
  const safeName = `${Date.now()}_${cleanFileName(file.name)}`;
  const fullPath = `${folderPath}/${safeName}`;
  const storageRef = ref(storage, fullPath);

  const task = uploadBytesResumable(storageRef, processed, {
    contentType: kind === 'pdf' ? 'application/pdf' : (processed instanceof Blob && processed.type ? processed.type : file.type),
  });

  await new Promise<void>((resolve, reject) => {
    task.on(
      'state_changed',
      (snap) => {
        if (onProgress && snap.totalBytes > 0) {
          onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => reject(err),
      () => resolve()
    );
  });

  const url = await getDownloadURL(storageRef);
  return {
    url,
    storagePath: fullPath,
    fileName: file.name,
    fileSize: processed.size,
  };
}

export async function deleteStorageAsset(storagePath?: string | null): Promise<void> {
  if (!storagePath) return;
  try {
    requireVerifiedAdmin();
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Non-blocking cleanup failure (e.g. file already removed)
  }
}

// ---- Mappers ----

function mapNote(id: string, data: Record<string, unknown>): NoteRecord {
  return {
    id,
    slug: String(data.slug || id),
    title: String(data.title || 'Untitled Note'),
    shortDescription: String(data.shortDescription || ''),
    category: String(data.category || 'General'),
    tags: Array.isArray(data.tags)
      ? data.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
      : [],
    coverImage: data.coverImage ? String(data.coverImage) : undefined,
    coverImagePath: data.coverImagePath ? String(data.coverImagePath) : undefined,
    blocks: Array.isArray(data.blocks) ? (data.blocks as NoteRecord['blocks']) : [],
    status: data.status === 'published' ? 'published' : 'draft',
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
    publishedAt: data.publishedAt ? toMillis(data.publishedAt) : null,
    createdBy: String(data.createdBy || ''),
  };
}

function mapRobotics(id: string, data: Record<string, unknown>): RoboticsProjectRecord {
  return {
    id,
    slug: String(data.slug || id),
    title: String(data.title || 'Untitled Project'),
    category: String(data.category || 'IoT & Robotics'),
    shortDescription: String(data.shortDescription || ''),
    fullDescription: data.fullDescription ? String(data.fullDescription) : '',
    projectStatus: (data.projectStatus as RoboticsProjectRecord['projectStatus']) || 'Planning',
    difficulty: (data.difficulty as RoboticsProjectRecord['difficulty']) || 'Intermediate',
    period: data.period ? String(data.period) : '',
    thumbnail: data.thumbnail ? String(data.thumbnail) : undefined,
    thumbnailPath: data.thumbnailPath ? String(data.thumbnailPath) : undefined,
    gallery: Array.isArray(data.gallery) ? (data.gallery as RoboticsProjectRecord['gallery']) : [],
    githubUrl: data.githubUrl ? String(data.githubUrl) : '',
    documentationUrl: data.documentationUrl ? String(data.documentationUrl) : '',
    demoUrl: data.demoUrl ? String(data.demoUrl) : '',
    components: Array.isArray(data.components) ? (data.components as RoboticsProjectRecord['components']) : [],
    connections: Array.isArray(data.connections) ? (data.connections as RoboticsProjectRecord['connections']) : [],
    diagramSettings: (data.diagramSettings as RoboticsProjectRecord['diagramSettings']) || {
      animateSignals: true,
      progressiveDraw: true,
      showPinLabels: true,
      showAllConnections: true,
      nodePositions: {},
    },
    docSections: Array.isArray(data.docSections) ? (data.docSections as RoboticsProjectRecord['docSections']) : [],
    status: data.status === 'published' ? 'published' : 'draft',
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
    publishedAt: data.publishedAt ? toMillis(data.publishedAt) : null,
    createdBy: String(data.createdBy || ''),
  };
}

function mapAchievement(id: string, data: Record<string, unknown>): AchievementRecord {
  return {
    id,
    title: String(data.title || 'Untitled Achievement'),
    organization: String(data.organization || ''),
    eventName: data.eventName ? String(data.eventName) : '',
    category: (data.category as AchievementRecord['category']) || 'Other',
    date: String(data.date || ''),
    description: data.description ? String(data.description) : '',
    details: data.details ? String(data.details) : '',
    certificateImageUrl: data.certificateImageUrl ? String(data.certificateImageUrl) : undefined,
    certificateImagePath: data.certificateImagePath ? String(data.certificateImagePath) : undefined,
    certificatePdfUrl: data.certificatePdfUrl ? String(data.certificatePdfUrl) : undefined,
    certificatePdfPath: data.certificatePdfPath ? String(data.certificatePdfPath) : undefined,
    certificatePdfName: data.certificatePdfName ? String(data.certificatePdfName) : undefined,
    verificationUrl: data.verificationUrl ? String(data.verificationUrl) : '',
    status: data.status === 'published' ? 'published' : 'draft',
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
    publishedAt: data.publishedAt ? toMillis(data.publishedAt) : null,
    createdBy: String(data.createdBy || ''),
  };
}

function mapResume(data: Record<string, unknown>): ResumeRecord {
  return {
    id: String(data.id || 'resume'),
    title: String(data.title || 'Resume'),
    version: String(data.version || 'v1.0'),
    description: data.description ? String(data.description) : '',
    pdfUrl: data.pdfUrl ? String(data.pdfUrl) : undefined,
    storagePath: data.storagePath ? String(data.storagePath) : undefined,
    fileName: data.fileName ? String(data.fileName) : undefined,
    fileSize: typeof data.fileSize === 'number' ? data.fileSize : undefined,
    status: data.status === 'published' ? 'published' : 'draft',
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
    publishedAt: data.publishedAt ? toMillis(data.publishedAt) : null,
    createdBy: String(data.createdBy || ''),
  };
}

// ---- Notes CRUD & Subscriptions ----

export function subscribeNotes(
  isAdmin: boolean,
  onData: (notes: NoteRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'notes';
  const q = isAdmin
    ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100))
    : query(collection(db, path), where('status', '==', 'published'), limit(100));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapNote(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAt - a.updatedAt);
      onData(items);
    },
    (err) => {
      console.warn('Notes subscription error:', err);
      onError?.(err);
    }
  );
}

export async function getNoteBySlug(slug: string, isAdmin: boolean): Promise<NoteRecord | null> {
  const path = 'notes';
  try {
    const q = isAdmin
      ? query(collection(db, path), where('slug', '==', slug), limit(1))
      : query(collection(db, path), where('slug', '==', slug), where('status', '==', 'published'), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapNote(d.id, d.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveNote(
  note: Omit<NoteRecord, 'createdAt' | 'updatedAt' | 'publishedAt' | 'createdBy'>,
  isExisting: boolean,
  nextStatus: PublishStatus
): Promise<void> {
  const user = requireVerifiedAdmin();
  const path = `notes/${note.id}`;
  const docRef = doc(db, 'notes', note.id);

  const sanitizedSlug = slugify(note.slug || note.title);
  const coverUrl = sanitizeUrl(note.coverImage) || '';

  const sanitizedTags = Array.from(
    new Set(
      (note.tags || [])
        .map((t) => t.trim().slice(0, 40))
        .filter(Boolean)
    )
  ).slice(0, 20);

  const baseData = stripUndefined({
    slug: sanitizedSlug,
    title: note.title.trim().slice(0, 200),
    shortDescription: note.shortDescription.trim().slice(0, 600),
    category: (note.category.trim() || 'General').slice(0, 80),
    tags: sanitizedTags,
    coverImage: coverUrl,
    coverImagePath: note.coverImagePath || '',
    blocks: note.blocks.slice(0, 80),
    status: nextStatus,
  });

  try {
    if (isExisting) {
      await updateDoc(docRef, {
        ...baseData,
        updatedAt: serverTimestamp(),
        publishedAt: nextStatus === 'published' ? serverTimestamp() : null,
      });
    } else {
      await setDoc(docRef, {
        id: note.id,
        ...baseData,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        publishedAt: nextStatus === 'published' ? serverTimestamp() : null,
      });
    }
  } catch (err) {
    handleFirestoreError(err, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteNote(noteId: string, storagePaths: string[] = []): Promise<void> {
  requireVerifiedAdmin();
  const path = `notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'notes', noteId));
    await Promise.all(storagePaths.map((p) => deleteStorageAsset(p)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- Robotics Projects CRUD & Subscriptions ----

export function subscribeRoboticsProjects(
  isAdmin: boolean,
  onData: (projects: RoboticsProjectRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'robotics_projects';
  const q = isAdmin
    ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(60))
    : query(collection(db, path), where('status', '==', 'published'), limit(60));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapRobotics(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAt - a.updatedAt);
      onData(items);
    },
    (err) => {
      console.warn('Robotics subscription error:', err);
      onError?.(err);
    }
  );
}

export async function getRoboticsProjectBySlug(
  slug: string,
  isAdmin: boolean
): Promise<RoboticsProjectRecord | null> {
  const path = 'robotics_projects';
  try {
    const q = isAdmin
      ? query(collection(db, path), where('slug', '==', slug), limit(1))
      : query(collection(db, path), where('slug', '==', slug), where('status', '==', 'published'), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapRobotics(d.id, d.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveRoboticsProject(
  project: Omit<RoboticsProjectRecord, 'createdAt' | 'updatedAt' | 'publishedAt' | 'createdBy'>,
  isExisting: boolean,
  nextStatus: PublishStatus
): Promise<void> {
  const user = requireVerifiedAdmin();
  const path = `robotics_projects/${project.id}`;
  const docRef = doc(db, 'robotics_projects', project.id);

  const sanitizedSlug = slugify(project.slug || project.title);
  const baseData = stripUndefined({
    slug: sanitizedSlug,
    title: project.title.trim().slice(0, 200),
    category: (project.category.trim() || 'IoT & Robotics').slice(0, 80),
    shortDescription: project.shortDescription.trim().slice(0, 600),
    fullDescription: (project.fullDescription || '').trim().slice(0, 6000),
    projectStatus: project.projectStatus,
    difficulty: project.difficulty,
    period: (project.period || '').trim().slice(0, 80),
    thumbnail: sanitizeUrl(project.thumbnail) || '',
    thumbnailPath: project.thumbnailPath || '',
    gallery: (project.gallery || []).slice(0, 30),
    githubUrl: sanitizeUrl(project.githubUrl) || '',
    documentationUrl: sanitizeUrl(project.documentationUrl) || '',
    demoUrl: sanitizeUrl(project.demoUrl) || '',
    components: project.components.slice(0, 60),
    connections: project.connections.slice(0, 160),
    diagramSettings: project.diagramSettings,
    docSections: project.docSections.slice(0, 30),
    status: nextStatus,
  });

  try {
    if (isExisting) {
      await updateDoc(docRef, {
        ...baseData,
        updatedAt: serverTimestamp(),
        publishedAt: nextStatus === 'published' ? serverTimestamp() : null,
      });
    } else {
      await setDoc(docRef, {
        id: project.id,
        ...baseData,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        publishedAt: nextStatus === 'published' ? serverTimestamp() : null,
      });
    }
  } catch (err) {
    handleFirestoreError(err, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteRoboticsProject(projectId: string, storagePaths: string[] = []): Promise<void> {
  requireVerifiedAdmin();
  const path = `robotics_projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'robotics_projects', projectId));
    await Promise.all(storagePaths.map((p) => deleteStorageAsset(p)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- Achievements CRUD & Subscriptions ----

export function subscribeAchievements(
  isAdmin: boolean,
  onData: (items: AchievementRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'achievements';
  const q = isAdmin
    ? query(collection(db, path), orderBy('date', 'desc'), limit(150))
    : query(collection(db, path), where('status', '==', 'published'), limit(150));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapAchievement(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
      onData(items);
    },
    (err) => {
      console.warn('Achievements subscription error:', err);
      onError?.(err);
    }
  );
}

export async function saveAchievement(
  item: Omit<AchievementRecord, 'createdAt' | 'updatedAt' | 'publishedAt' | 'createdBy'>,
  isExisting: boolean,
  nextStatus: PublishStatus
): Promise<void> {
  const user = requireVerifiedAdmin();
  const path = `achievements/${item.id}`;
  const docRef = doc(db, 'achievements', item.id);

  const baseData = stripUndefined({
    title: item.title.trim().slice(0, 200),
    organization: item.organization.trim().slice(0, 160),
    eventName: (item.eventName || '').trim().slice(0, 160),
    category: item.category,
    date: item.date.trim().slice(0, 40),
    description: (item.description || '').trim().slice(0, 1200),
    details: (item.details || '').trim().slice(0, 4000),
    certificateImageUrl: sanitizeUrl(item.certificateImageUrl) || '',
    certificateImagePath: item.certificateImagePath || '',
    certificatePdfUrl: sanitizeUrl(item.certificatePdfUrl) || '',
    certificatePdfPath: item.certificatePdfPath || '',
    certificatePdfName: (item.certificatePdfName || '').slice(0, 240),
    verificationUrl: sanitizeUrl(item.verificationUrl) || '',
    status: nextStatus,
  });

  try {
    if (isExisting) {
      await updateDoc(docRef, {
        ...baseData,
        updatedAt: serverTimestamp(),
        publishedAt: nextStatus === 'published' ? serverTimestamp() : null,
      });
    } else {
      await setDoc(docRef, {
        id: item.id,
        ...baseData,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        publishedAt: nextStatus === 'published' ? serverTimestamp() : null,
      });
    }
  } catch (err) {
    handleFirestoreError(err, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteAchievement(id: string, storagePaths: string[] = []): Promise<void> {
  requireVerifiedAdmin();
  const path = `achievements/${id}`;
  try {
    await deleteDoc(doc(db, 'achievements', id));
    await Promise.all(storagePaths.map((p) => deleteStorageAsset(p)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- Resume CRUD & Subscriptions ----

export function subscribeResume(
  isAdmin: boolean,
  onData: (resume: ResumeRecord | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const docRef = doc(db, 'portfolio_content', 'resume');
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const mapped = mapResume(snap.data() as Record<string, unknown>);
      if (!isAdmin && mapped.status !== 'published') {
        onData(null);
        return;
      }
      onData(mapped);
    },
    (err) => {
      // Public user hitting missing/draft resume doc produces permission-denied gracefully
      const msg = err instanceof Error ? err.message : String(err);
      if (!isAdmin && msg.includes('permission-denied')) {
        onData(null);
        return;
      }
      console.warn('Resume subscription error:', err);
      onError?.(err);
    }
  );
}

export async function saveResume(
  resume: Omit<ResumeRecord, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt' | 'createdBy'>,
  nextStatus: PublishStatus
): Promise<void> {
  const user = requireVerifiedAdmin();
  const path = 'portfolio_content/resume';
  const docRef = doc(db, 'portfolio_content', 'resume');

  let exists = false;
  try {
    const snap = await getDoc(docRef);
    exists = snap.exists();
  } catch {
    exists = false;
  }

  const baseData = stripUndefined({
    title: (resume.title.trim() || 'Resume').slice(0, 160),
    version: (resume.version.trim() || 'v1.0').slice(0, 60),
    description: (resume.description || '').trim().slice(0, 1000),
    pdfUrl: sanitizeUrl(resume.pdfUrl) || '',
    storagePath: resume.storagePath || '',
    fileName: (resume.fileName || '').slice(0, 240),
    fileSize: typeof resume.fileSize === 'number' ? resume.fileSize : 0,
    status: nextStatus,
  });

  try {
    if (exists) {
      await updateDoc(docRef, {
        ...baseData,
        updatedAt: serverTimestamp(),
        publishedAt: nextStatus === 'published' ? serverTimestamp() : null,
      });
    } else {
      await setDoc(docRef, {
        id: 'resume',
        ...baseData,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        publishedAt: nextStatus === 'published' ? serverTimestamp() : null,
      });
    }
  } catch (err) {
    handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteResume(storagePath?: string): Promise<void> {
  requireVerifiedAdmin();
  const path = 'portfolio_content/resume';
  try {
    await deleteDoc(doc(db, 'portfolio_content', 'resume'));
    if (storagePath) {
      await deleteStorageAsset(storagePath);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
