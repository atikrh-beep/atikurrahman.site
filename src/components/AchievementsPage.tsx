import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  ArrowUpDown,
  EyeOff,
  Send,
  X,
  Save,
  Search,
} from 'lucide-react';
import { ScrollReveal } from './ScrollReveal.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  AchievementCategory,
  AchievementRecord,
  ACHIEVEMENT_CATEGORIES,
  PublishStatus,
} from '../types/cms.ts';
import {
  subscribeAchievements,
  saveAchievement,
  deleteAchievement,
  deleteStorageAsset,
} from '../services/cmsService.ts';
import { formatDate, generateId, sanitizeUrl } from '../utils/urlSafety.ts';
import { extractFriendlyFirebaseError } from '../firebase.ts';
import { ImageLightbox } from './ImageLightbox.tsx';
import { PdfViewerModal } from './cms/PdfViewerModal.tsx';
import { AssetUploadField } from './cms/AssetUploadField.tsx';
import { ConfirmDialog } from './cms/ConfirmDialog.tsx';
import { ToastBanner } from './cms/ToastBanner.tsx';

interface AchievementsPageProps {
  onBackToHome?: () => void;
}

interface AchievementEditorModalProps {
  initialItem: AchievementRecord | null;
  onClose: () => void;
  onSaved: (status: PublishStatus) => void;
}

const AchievementEditorModal: React.FC<AchievementEditorModalProps> = ({
  initialItem,
  onClose,
  onSaved,
}) => {
  const isExisting = Boolean(initialItem);
  const [itemId] = useState(() => initialItem?.id || generateId('ach'));
  const [title, setTitle] = useState(initialItem?.title || '');
  const [organization, setOrganization] = useState(initialItem?.organization || '');
  const [eventName, setEventName] = useState(initialItem?.eventName || '');
  const [category, setCategory] = useState<AchievementCategory>(
    initialItem?.category || 'Technical Certifications'
  );
  const [date, setDate] = useState(initialItem?.date || new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState(initialItem?.description || '');
  const [details, setDetails] = useState(initialItem?.details || '');
  const [verificationUrl, setVerificationUrl] = useState(initialItem?.verificationUrl || '');
  const [certificateImageUrl, setCertificateImageUrl] = useState(initialItem?.certificateImageUrl || '');
  const [certificateImagePath, setCertificateImagePath] = useState(initialItem?.certificateImagePath || '');
  const [certificatePdfUrl, setCertificatePdfUrl] = useState(initialItem?.certificatePdfUrl || '');
  const [certificatePdfPath, setCertificatePdfPath] = useState(initialItem?.certificatePdfPath || '');
  const [certificatePdfName, setCertificatePdfName] = useState(initialItem?.certificatePdfName || '');

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const initialSnapshot = useMemo(
    () =>
      JSON.stringify({
        title: initialItem?.title || '',
        organization: initialItem?.organization || '',
        eventName: initialItem?.eventName || '',
        category: initialItem?.category || 'Technical Certifications',
        date: initialItem?.date || '',
        description: initialItem?.description || '',
        details: initialItem?.details || '',
        verificationUrl: initialItem?.verificationUrl || '',
        certificateImageUrl: initialItem?.certificateImageUrl || '',
        certificatePdfUrl: initialItem?.certificatePdfUrl || '',
      }),
    []
  );

  const currentSnapshot = JSON.stringify({
    title,
    organization,
    eventName,
    category,
    date,
    description,
    details,
    verificationUrl,
    certificateImageUrl,
    certificatePdfUrl,
  });

  const isDirty = isExisting
    ? currentSnapshot !== initialSnapshot
    : Boolean(title.trim() || organization.trim() || description.trim() || certificateImageUrl || certificatePdfUrl);

  const handleRequestClose = () => {
    if (isSaving) return;
    if (isDirty) {
      setConfirmDiscard(true);
    } else {
      onClose();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmDiscard) handleRequestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleSave = async (status: PublishStatus) => {
    setError(null);
    if (!title.trim()) {
      setError('Title is required.');
      return;
    }
    if (title.trim().length > 200) {
      setError('Title must be 200 characters or fewer.');
      return;
    }
    if (!organization.trim()) {
      setError('Organization is required.');
      return;
    }
    if (organization.trim().length > 160) {
      setError('Organization must be 160 characters or fewer.');
      return;
    }
    if (eventName.trim().length > 160) {
      setError('Event name must be 160 characters or fewer.');
      return;
    }
    if (!date.trim()) {
      setError('Date is required.');
      return;
    }
    if (description.trim().length > 1200) {
      setError('Short description must be 1200 characters or fewer.');
      return;
    }
    if (details.trim().length > 4000) {
      setError('Additional details must be 4000 characters or fewer.');
      return;
    }
    if (verificationUrl.trim() && !sanitizeUrl(verificationUrl)) {
      setError('Verification URL must start with https://, http://, or /.');
      return;
    }
    if (certificateImageUrl.trim() && !sanitizeUrl(certificateImageUrl)) {
      setError('Certificate image URL must start with https://, http://, or /.');
      return;
    }
    if (certificatePdfUrl.trim() && !sanitizeUrl(certificatePdfUrl)) {
      setError('Certificate PDF URL must start with https://, http://, or /.');
      return;
    }

    setIsSaving(true);
    try {
      await saveAchievement(
        {
          id: itemId,
          title: title.trim(),
          organization: organization.trim(),
          eventName: eventName.trim(),
          category,
          date: date.trim(),
          description: description.trim(),
          details: details.trim(),
          certificateImageUrl,
          certificateImagePath,
          certificatePdfUrl,
          certificatePdfPath,
          certificatePdfName,
          verificationUrl: verificationUrl.trim(),
          status,
        },
        isExisting,
        status
      );

      // Clean up replaced or removed Storage files only after Firestore save succeeds
      if (
        initialItem?.certificateImagePath &&
        initialItem.certificateImagePath !== certificateImagePath
      ) {
        await deleteStorageAsset(initialItem.certificateImagePath);
      }
      if (
        initialItem?.certificatePdfPath &&
        initialItem.certificatePdfPath !== certificatePdfPath
      ) {
        await deleteStorageAsset(initialItem.certificatePdfPath);
      }

      onSaved(status);
    } catch (err) {
      setError(extractFriendlyFirebaseError(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isExisting ? 'Edit Achievement or Certificate' : 'Add Achievement or Certificate'}
      className="fixed inset-0 z-[99950] bg-black/70 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 sm:p-5 overflow-y-auto"
      onClick={handleRequestClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)] m-0">
              {isExisting ? 'Edit Achievement / Certificate' : 'Add Achievement / Certificate'}
            </h2>
            <p className="text-[11px] font-mono text-[var(--text-muted)] m-0 mt-0.5">
              Upload a certificate photo, PDF, or both.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Close editor"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && <ToastBanner type="error" message={error} onDismiss={() => setError(null)} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Regional Robotics Challenge Finalist"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Organization *
              </label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="Issuing organization or institution"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Event Name
              </label>
              <input
                type="text"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="Optional event or program name"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AchievementCategory)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
              >
                {ACHIEVEMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Date *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Short Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary shown on the achievement card"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)] resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Additional Details
            </label>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Optional role, credential ID, team details, or outcomes"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)] resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Verification Link
            </label>
            <input
              type="url"
              value={verificationUrl}
              onChange={(e) => setVerificationUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
            <div className="space-y-2">
              <AssetUploadField
                label="Certificate Photo"
                folderPath={`achievements/${itemId}`}
                kind="image"
                url={certificateImageUrl || undefined}
                fileName={certificateImageUrl ? 'Certificate image' : undefined}
                onUploaded={(res) => {
                  setCertificateImageUrl(res.url);
                  setCertificateImagePath(res.storagePath);
                }}
                onRemove={() => {
                  setCertificateImageUrl('');
                  setCertificateImagePath('');
                }}
              />
              <input
                type="url"
                value={certificateImageUrl}
                onChange={(e) => {
                  setCertificateImageUrl(e.target.value);
                  setCertificateImagePath('');
                }}
                placeholder="Or paste photo URL (https://...)"
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--border-hover)]"
              />
            </div>

            <div className="space-y-2">
              <AssetUploadField
                label="Certificate PDF"
                folderPath={`achievements/${itemId}`}
                kind="pdf"
                url={certificatePdfUrl || undefined}
                fileName={certificatePdfName || (certificatePdfUrl ? 'Certificate PDF' : undefined)}
                onUploaded={(res) => {
                  setCertificatePdfUrl(res.url);
                  setCertificatePdfPath(res.storagePath);
                  setCertificatePdfName(res.fileName);
                }}
                onRemove={() => {
                  setCertificatePdfUrl('');
                  setCertificatePdfPath('');
                  setCertificatePdfName('');
                }}
              />
              <input
                type="url"
                value={certificatePdfUrl}
                onChange={(e) => {
                  setCertificatePdfUrl(e.target.value);
                  setCertificatePdfPath('');
                }}
                placeholder="Or paste PDF URL (https://...)"
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--border-hover)]"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleRequestClose}
            className="px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave('draft')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            Save Draft
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave('published')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-mono font-medium hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {isSaving ? 'Saving…' : 'Publish'}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDiscard}
        title="Discard unsaved changes?"
        message="You have unsaved changes in this achievement entry. Close without saving?"
        confirmLabel="Discard"
        isDestructive
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        onCancel={() => setConfirmDiscard(false)}
      />
    </div>
  );
};

export const AchievementsPage: React.FC<AchievementsPageProps> = ({ onBackToHome }) => {
  const { isAdmin, editMode, authReady } = useAuth();
  const canEdit = isAdmin && editMode;

  const [items, setItems] = useState<AchievementRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AchievementRecord | null>(null);
  const [itemToDelete, setItemToDelete] = useState<AchievementRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption?: string; alt?: string } | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{ url: string; title: string; fileName?: string } | null>(null);

  useEffect(() => {
    if (!authReady) return;
    setLoading(true);
    setError(null);
    const unsub = subscribeAchievements(
      isAdmin,
      (list) => {
        setItems(list);
        setLoading(false);
      },
      (err) => {
        setError(extractFriendlyFirebaseError(err));
        setLoading(false);
      }
    );
    return () => unsub();
  }, [authReady, isAdmin]);

  const visibleItems = useMemo(
    () => items.filter((item) => canEdit || item.status === 'published'),
    [items, canEdit]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = visibleItems.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.organization.toLowerCase().includes(q) ||
        (item.eventName || '').toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.details || '').toLowerCase().includes(q) ||
        (item.date || '').toLowerCase().includes(q)
      );
    });
    return [...base].sort((a, b) => {
      const cmp = (a.date || '').localeCompare(b.date || '') || a.updatedAt - b.updatedAt;
      return sortOrder === 'newest' ? -cmp : cmp;
    });
  }, [visibleItems, searchQuery, selectedCategory, sortOrder]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: visibleItems.length };
    visibleItems.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });
    return counts;
  }, [visibleItems]);

  const handleTogglePublish = async (item: AchievementRecord) => {
    setError(null);
    const nextStatus: PublishStatus = item.status === 'published' ? 'draft' : 'published';
    try {
      await saveAchievement(item, true, nextStatus);
      setStatusMessage(
        nextStatus === 'published'
          ? `"${item.title}" is now published.`
          : `"${item.title}" moved back to drafts.`
      );
    } catch (err) {
      setError(extractFriendlyFirebaseError(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    setError(null);
    try {
      const paths: string[] = [];
      if (itemToDelete.certificateImagePath) paths.push(itemToDelete.certificateImagePath);
      if (itemToDelete.certificatePdfPath) paths.push(itemToDelete.certificatePdfPath);
      await deleteAchievement(itemToDelete.id, paths);
      setStatusMessage(`Deleted "${itemToDelete.title}".`);
      setItemToDelete(null);
    } catch (err) {
      setError(extractFriendlyFirebaseError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="site-container pt-12 sm:pt-20 pb-14 sm:pb-16" aria-label="Achievements and Certificates Page">
      <div className="mb-6">
        <div className="flex items-center justify-between gap-3 mb-6">
          {onBackToHome ? (
            <ScrollReveal variant="fade-up" duration={500}>
              <button
                type="button"
                onClick={onBackToHome}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer select-none focus:outline-none focus-visible:underline"
              >
                <span>←</span>
                <span>Back to Home</span>
              </button>
            </ScrollReveal>
          ) : (
            <span />
          )}

          {/* Admin-only + Add Achievement button in upper-right area */}
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setEditorOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-mono font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Achievement</span>
            </button>
          )}
        </div>

        <ScrollReveal variant="mask-up" delay={40} duration={650}>
          <span className="inline-block text-xs uppercase tracking-widest font-mono text-[var(--text-muted)] select-none mb-2">
            Milestones & Credentials
          </span>
        </ScrollReveal>

        <ScrollReveal variant="mask-up" delay={80} duration={700}>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.15]">
            Achievements & Certificates
          </h1>
        </ScrollReveal>
      </div>

      {error && (
        <div className="mb-5">
          <ToastBanner type="error" message={error} onDismiss={() => setError(null)} />
        </div>
      )}
      {statusMessage && (
        <div className="mb-5">
          <ToastBanner type="success" message={statusMessage} onDismiss={() => setStatusMessage(null)} />
        </div>
      )}

      {/* Search, Filters & chronological sort (shown when entries exist) */}
      {visibleItems.length > 0 && (
        <div className="flex flex-col gap-3 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative max-w-md w-full">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search achievements, organizations, or events..."
                aria-label="Search achievements and certificates"
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)]"
              />
            </div>

            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <ArrowUpDown className="w-3 h-3" />
              {sortOrder === 'newest' ? 'Newest First' : 'Oldest First'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Achievement categories">
            {['All', ...ACHIEVEMENT_CATEGORIES].map((cat) => {
              const count = categoryCounts[cat] || 0;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--text-primary)] text-[var(--bg-page)] font-medium'
                      : 'border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat}
                  {count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Content / Empty State */}
      {loading ? (
        <p className="text-xs font-mono text-[var(--text-muted)]">Loading achievements & certificates…</p>
      ) : visibleItems.length === 0 ? (
        <ScrollReveal variant="fade-up" delay={140} duration={650}>
          <p className="text-sm sm:text-[15px] text-[var(--text-body)] leading-relaxed font-normal max-w-2xl">
            No achievements or certificates added yet.
          </p>
        </ScrollReveal>
      ) : filteredItems.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">
          No achievements or certificates match your search or category filter.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const safeVerifyUrl = sanitizeUrl(item.verificationUrl);
            const safeImgUrl = sanitizeUrl(item.certificateImageUrl);
            const safePdfUrl = sanitizeUrl(item.certificatePdfUrl);

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)] transition-colors overflow-hidden flex flex-col"
              >
                {safeImgUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        url: safeImgUrl,
                        caption: `${item.title} — ${item.organization}`,
                        alt: item.title,
                      })
                    }
                    className="block w-full h-48 overflow-hidden cursor-pointer border-0 p-0 bg-[var(--accent-tint)]"
                  >
                    <img
                      src={safeImgUrl}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                    />
                  </button>
                )}

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDate(item.date)}</span>
                      {canEdit && item.status === 'draft' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-600 dark:text-amber-400">Draft</span>
                        </>
                      )}
                    </div>

                    <h2 className="text-base sm:text-lg font-semibold tracking-tight text-[var(--text-primary)] m-0">
                      {item.title}
                    </h2>

                    <p className="text-xs font-mono text-[var(--text-muted)] m-0">
                      {item.organization}
                      {item.eventName ? ` — ${item.eventName}` : ''}
                    </p>

                    {item.description && (
                      <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed m-0">
                        {item.description}
                      </p>
                    )}

                    {item.details && (
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed whitespace-pre-line pt-1 m-0">
                        {item.details}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                    <div className="flex flex-wrap items-center gap-2">
                      {safeImgUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              url: safeImgUrl,
                              caption: `${item.title} — ${item.organization}`,
                              alt: item.title,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap"
                        >
                          <ImageIcon className="w-3 h-3" />
                          View Photo
                        </button>
                      )}

                      {safePdfUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setPdfPreview({
                              url: safePdfUrl,
                              title: item.title,
                              fileName: item.certificatePdfName,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap"
                        >
                          <FileText className="w-3 h-3" />
                          View PDF
                        </button>
                      )}

                      {safeVerifyUrl && (
                        <a
                          href={safeVerifyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] whitespace-nowrap"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Verify
                        </a>
                      )}
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(item)}
                          aria-label={item.status === 'published' ? `Unpublish ${item.title}` : `Publish ${item.title}`}
                          title={item.status === 'published' ? 'Move to Drafts' : 'Publish'}
                          className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          {item.status === 'published' ? (
                            <EyeOff className="w-3 h-3" />
                          ) : (
                            <Send className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setEditorOpen(true);
                          }}
                          aria-label={`Edit ${item.title}`}
                          className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemToDelete(item)}
                          aria-label={`Delete ${item.title}`}
                          className="p-1.5 rounded-lg border border-red-500/20 text-red-500/80 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {lightboxImage && (
        <ImageLightbox
          url={lightboxImage.url}
          caption={lightboxImage.caption}
          alt={lightboxImage.alt}
          onClose={() => setLightboxImage(null)}
        />
      )}

      {pdfPreview && (
        <PdfViewerModal
          url={pdfPreview.url}
          title={pdfPreview.title}
          fileName={pdfPreview.fileName}
          onClose={() => setPdfPreview(null)}
        />
      )}

      {editorOpen && canEdit && (
        <AchievementEditorModal
          initialItem={editingItem}
          onClose={() => {
            setEditorOpen(false);
            setEditingItem(null);
          }}
          onSaved={(status) => {
            setEditorOpen(false);
            setEditingItem(null);
            setStatusMessage(
              status === 'published' ? 'Achievement published.' : 'Draft saved.'
            );
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(itemToDelete)}
        title="Delete entry?"
        message={`Permanently delete "${itemToDelete?.title || ''}" and any attached certificate files?`}
        confirmLabel="Delete"
        isDestructive
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setItemToDelete(null)}
      />
    </div>
  );
};
