import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  Upload,
  Pencil,
  Trash2,
  EyeOff,
  Send,
  FileText,
  X,
  Save,
} from 'lucide-react';
import { ScrollReveal } from './ScrollReveal.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { PublishStatus, ResumeRecord } from '../types/cms.ts';
import {
  subscribeResume,
  saveResume,
  deleteResume,
  deleteStorageAsset,
} from '../services/cmsService.ts';
import { formatDate, formatFileSize, sanitizeUrl } from '../utils/urlSafety.ts';
import { extractFriendlyFirebaseError } from '../firebase.ts';
import { AssetUploadField } from './cms/AssetUploadField.tsx';
import { ConfirmDialog } from './cms/ConfirmDialog.tsx';
import { ToastBanner } from './cms/ToastBanner.tsx';

interface ResumePageProps {
  onBackToHome?: () => void;
}

interface ResumeEditorModalProps {
  initialResume: ResumeRecord | null;
  onClose: () => void;
  onSaved: (status: PublishStatus) => void;
}

const ResumeEditorModal: React.FC<ResumeEditorModalProps> = ({
  initialResume,
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState(initialResume?.title || 'Atikur Rahman — Resume');
  const [version, setVersion] = useState(initialResume?.version || 'v1.0');
  const [description, setDescription] = useState(initialResume?.description || '');
  const [pdfUrl, setPdfUrl] = useState(initialResume?.pdfUrl || '');
  const [storagePath, setStoragePath] = useState(initialResume?.storagePath || '');
  const [fileName, setFileName] = useState(initialResume?.fileName || '');
  const [fileSize, setFileSize] = useState<number>(initialResume?.fileSize || 0);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isSaving, onClose]);

  const handleSave = async (status: PublishStatus) => {
    setError(null);
    if (!title.trim()) {
      setError('Resume title is required.');
      return;
    }
    if (!pdfUrl) {
      setError('Please upload a PDF file before saving.');
      return;
    }

    setIsSaving(true);
    try {
      await saveResume(
        {
          title: title.trim(),
          version: version.trim() || 'v1.0',
          description: description.trim(),
          pdfUrl,
          storagePath,
          fileName,
          fileSize,
          status,
        },
        status
      );

      // Delete old PDF from Storage only after Firestore update succeeds
      if (initialResume?.storagePath && initialResume.storagePath !== storagePath) {
        await deleteStorageAsset(initialResume.storagePath);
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
      aria-label={initialResume ? 'Manage Resume' : 'Upload Resume'}
      className="fixed inset-0 z-[99950] bg-black/70 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 sm:p-5 overflow-y-auto"
      onClick={() => !isSaving && onClose()}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)] m-0">
              {initialResume ? 'Update Resume' : 'Upload Resume'}
            </h2>
            <p className="text-[11px] font-mono text-[var(--text-muted)] m-0 mt-0.5">
              Upload a PDF resume (max 10 MB) and manage its version metadata.
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Close resume editor"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && <ToastBanner type="error" message={error} onDismiss={() => setError(null)} />}

          <AssetUploadField
            label="Resume PDF *"
            folderPath="resume"
            kind="pdf"
            url={pdfUrl || undefined}
            fileName={fileName || undefined}
            fileSize={fileSize || undefined}
            onUploaded={(res) => {
              setPdfUrl(res.url);
              setStoragePath(res.storagePath);
              setFileName(res.fileName);
              setFileSize(res.fileSize);
            }}
            onRemove={() => {
              setPdfUrl('');
              setStoragePath('');
              setFileName('');
              setFileSize(0);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Atikur Rahman — Resume"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Version
              </label>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="v1.0"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Notes / Summary
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional note about what changed in this revision"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)] resize-y"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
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
    </div>
  );
};

export const ResumePage: React.FC<ResumePageProps> = ({ onBackToHome }) => {
  const { isAdmin, editMode, authReady } = useAuth();
  const canEdit = isAdmin && editMode;

  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    setLoading(true);
    setError(null);
    const unsub = subscribeResume(
      isAdmin,
      (doc) => {
        setResume(doc);
        setLoading(false);
      },
      (err) => {
        setError(extractFriendlyFirebaseError(err));
        setLoading(false);
      }
    );
    return () => unsub();
  }, [authReady, isAdmin]);

  const safePdfUrl = sanitizeUrl(resume?.pdfUrl);
  const visibleResume = resume && (canEdit || resume.status === 'published') ? resume : null;

  const handleTogglePublish = async () => {
    if (!resume) return;
    setError(null);
    const nextStatus: PublishStatus = resume.status === 'published' ? 'draft' : 'published';
    try {
      await saveResume(resume, nextStatus);
      setStatusMessage(
        nextStatus === 'published' ? 'Resume published.' : 'Resume moved back to draft.'
      );
    } catch (err) {
      setError(extractFriendlyFirebaseError(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!resume) return;
    setIsDeleting(true);
    setError(null);
    try {
      await deleteResume(resume.storagePath);
      setStatusMessage('Resume removed.');
      setConfirmDelete(false);
    } catch (err) {
      setError(extractFriendlyFirebaseError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="site-container pt-12 sm:pt-20 pb-14 sm:pb-16" aria-label="Resume Page">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          {onBackToHome && (
            <ScrollReveal variant="fade-up" duration={500}>
              <button
                type="button"
                onClick={onBackToHome}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150 mb-6 cursor-pointer select-none focus:outline-none focus-visible:underline"
              >
                <span>←</span>
                <span>Back to Home</span>
              </button>
            </ScrollReveal>
          )}

          <ScrollReveal variant="mask-up" delay={40} duration={650}>
            <span className="inline-block text-xs uppercase tracking-widest font-mono text-[var(--text-muted)] select-none mb-2">
              Curriculum Vitae
            </span>
          </ScrollReveal>

          <ScrollReveal variant="mask-up" delay={80} duration={700}>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.15]">
              Resume
            </h1>
          </ScrollReveal>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setEditorOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-mono font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 mt-1"
          >
            {resume ? <Pencil className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
            {resume ? 'UPDATE' : 'UPLOAD'}
          </button>
        )}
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

      {loading ? (
        <p className="text-xs font-mono text-[var(--text-muted)]">Loading resume…</p>
      ) : !visibleResume || !safePdfUrl ? (
        <ScrollReveal variant="fade-up" delay={140} duration={650}>
          <p className="text-sm sm:text-[15px] text-[var(--text-body)] leading-relaxed font-normal max-w-2xl">
            No resume uploaded yet.
          </p>
        </ScrollReveal>
      ) : (
        <div className="space-y-5">
          {/* Metadata & Action Toolbar */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-tint)] flex items-center justify-center shrink-0 mt-0.5">
                <FileText className="w-4 h-4 text-[var(--text-primary)]" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-[var(--text-primary)] m-0">
                    {visibleResume.title}
                  </h2>
                  {canEdit && visibleResume.status === 'draft' && (
                    <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                      Draft
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                  <span>{visibleResume.version}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Updated {formatDate(visibleResume.updatedAt)}</span>
                  {visibleResume.fileSize ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatFileSize(visibleResume.fileSize)}</span>
                    </>
                  ) : null}
                  {visibleResume.fileName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-[200px]">{visibleResume.fileName}</span>
                    </>
                  )}
                </div>
                {visibleResume.description && (
                  <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed m-0 pt-0.5">
                    {visibleResume.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={safePdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open in New Tab
              </a>
              <a
                href={safePdfUrl}
                download={visibleResume.fileName || 'resume.pdf'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-mono font-medium hover:opacity-90 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>

              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={handleTogglePublish}
                    aria-label={visibleResume.status === 'published' ? 'Unpublish resume' : 'Publish resume'}
                    title={visibleResume.status === 'published' ? 'Move to Draft' : 'Publish'}
                    className="p-2 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {visibleResume.status === 'published' ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    aria-label="Remove resume"
                    title="Remove resume"
                    className="p-2 rounded-lg border border-red-500/20 text-red-500/80 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Inline PDF Preview */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <iframe
              src={safePdfUrl}
              title={visibleResume.title}
              className="w-full h-[65vh] sm:h-[78vh] min-h-[420px] bg-white border-0"
            />
          </div>
          <p className="text-[11px] font-mono text-[var(--text-muted)] m-0">
            If your browser does not display the embedded PDF preview, use “Open in New Tab” or “Download” above.
          </p>
        </div>
      )}

      {editorOpen && canEdit && (
        <ResumeEditorModal
          initialResume={resume}
          onClose={() => setEditorOpen(false)}
          onSaved={(status) => {
            setEditorOpen(false);
            setStatusMessage(
              status === 'published' ? 'Resume published.' : 'Resume draft saved.'
            );
          }}
        />
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Remove resume?"
        message="Permanently delete the uploaded resume PDF and its metadata?"
        confirmLabel="Remove"
        isDestructive
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
};
