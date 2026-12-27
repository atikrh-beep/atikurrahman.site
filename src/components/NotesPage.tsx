import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, ArrowLeft, EyeOff, Send } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import { NoteRecord } from '../types/cms.ts';
import { subscribeNotes, deleteNote, saveNote } from '../services/cmsService.ts';
import { formatDate } from '../utils/urlSafety.ts';
import { extractFriendlyFirebaseError } from '../firebase.ts';
import { MarkdownRenderer } from './cms/MarkdownRenderer.tsx';
import { CodeBlockView } from './cms/CodeBlockView.tsx';
import { ImageLightbox } from './ImageLightbox.tsx';
import { NoteEditorModal } from './cms/NoteEditorModal.tsx';
import { ConfirmDialog } from './cms/ConfirmDialog.tsx';
import { ToastBanner } from './cms/ToastBanner.tsx';

interface NotesPageProps {
  onBackToHome?: () => void;
  onSelectNote?: (slug: string) => void;
}

export const NotesPage: React.FC<NotesPageProps> = ({ onBackToHome }) => {
  const { isAdmin, editMode, authReady } = useAuth();
  const canEdit = isAdmin && editMode;
  const { noteSlug, navigate } = useRouter();

  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedTag, setSelectedTag] = useState<string>('All');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteRecord | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<NoteRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption?: string; alt?: string } | null>(null);

  useEffect(() => {
    if (!authReady) return;
    setLoading(true);
    setLoadError(null);
    const unsub = subscribeNotes(
      isAdmin,
      (list) => {
        setNotes(list);
        setLoading(false);
      },
      (err) => {
        setLoadError(extractFriendlyFirebaseError(err));
        setLoading(false);
      }
    );
    return () => unsub();
  }, [authReady, isAdmin]);

  const visibleNotes = useMemo(
    () => notes.filter((n) => canEdit || n.status === 'published'),
    [notes, canEdit]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    visibleNotes.forEach((n) => {
      if (n.category) set.add(n.category);
    });
    return ['All', ...Array.from(set).sort()];
  }, [visibleNotes]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    visibleNotes.forEach((n) => {
      (n.tags || []).forEach((t) => {
        if (t.trim()) set.add(t.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [visibleNotes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleNotes.filter((note) => {
      if (selectedCategory !== 'All' && note.category !== selectedCategory) return false;
      if (selectedTag !== 'All' && !(note.tags || []).includes(selectedTag)) return false;
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.shortDescription.toLowerCase().includes(q) ||
        note.category.toLowerCase().includes(q) ||
        (note.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [visibleNotes, searchQuery, selectedCategory, selectedTag]);

  const activeNote = useMemo(() => {
    if (!noteSlug) return null;
    const found = notes.find((n) => n.slug === noteSlug) || null;
    if (found && !canEdit && found.status !== 'published') return null;
    return found;
  }, [notes, noteSlug, canEdit]);

  const handleConfirmDelete = async () => {
    if (!noteToDelete) return;
    setIsDeleting(true);
    setLoadError(null);
    try {
      const paths: string[] = [];
      if (noteToDelete.coverImagePath) paths.push(noteToDelete.coverImagePath);
      await deleteNote(noteToDelete.id, paths);
      setStatusMessage(`Deleted "${noteToDelete.title}".`);
      if (noteSlug === noteToDelete.slug) {
        navigate('/notes');
      }
      setNoteToDelete(null);
    } catch (err) {
      setLoadError(extractFriendlyFirebaseError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleTogglePublish = async (note: NoteRecord) => {
    setLoadError(null);
    const nextStatus = note.status === 'published' ? 'draft' : 'published';
    try {
      await saveNote(note, true, nextStatus);
      setStatusMessage(
        nextStatus === 'published'
          ? `"${note.title}" is now published.`
          : `"${note.title}" moved back to drafts.`
      );
    } catch (err) {
      setLoadError(extractFriendlyFirebaseError(err));
    }
  };

  // Detailed Reading View (/notes/:slug)
  if (noteSlug) {
    if (loading) {
      return (
        <div className="site-container pt-12 sm:pt-20 pb-16">
          <p className="text-xs font-mono text-[var(--text-muted)]">Loading note…</p>
        </div>
      );
    }

    if (!activeNote) {
      return (
        <div className="site-container pt-12 sm:pt-20 pb-16 space-y-4">
          <button
            type="button"
            onClick={() => navigate('/notes')}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Notes
          </button>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Note not found</h1>
          <p className="text-sm text-[var(--text-body)] m-0">
            This note may not be published yet or may have been removed.
          </p>
        </div>
      );
    }

    return (
      <article className="site-container pt-12 sm:pt-20 pb-16" aria-label={activeNote.title}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
          <button
            type="button"
            onClick={() => navigate('/notes')}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Notes
          </button>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleTogglePublish(activeNote)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
              >
                {activeNote.status === 'published' ? (
                  <>
                    <EyeOff className="w-3 h-3" />
                    Unpublish
                  </>
                ) : (
                  <>
                    <Send className="w-3 h-3" />
                    Publish
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingNote(activeNote);
                  setEditorOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setNoteToDelete(activeNote)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/25 text-xs font-mono text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Delete
              </button>
            </div>
          )}
        </div>

        {loadError && <div className="mb-4"><ToastBanner type="error" message={loadError} onDismiss={() => setLoadError(null)} /></div>}
        {statusMessage && <div className="mb-4"><ToastBanner type="success" message={statusMessage} onDismiss={() => setStatusMessage(null)} /></div>}

        <header className="space-y-3 pb-8 mb-8 border-b border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--text-muted)]">
            <span>{activeNote.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Published {formatDate(activeNote.publishedAt || activeNote.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Updated {formatDate(activeNote.updatedAt)}</span>
            {canEdit && activeNote.status === 'draft' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-600 dark:text-amber-400">Draft</span>
              </>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight text-balance">
            {activeNote.title}
          </h1>
          {activeNote.shortDescription && (
            <p className="text-sm sm:text-base text-[var(--text-body)] leading-relaxed max-w-3xl m-0">
              {activeNote.shortDescription}
            </p>
          )}
          {activeNote.tags && activeNote.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {activeNote.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    setSelectedTag(tag);
                    navigate('/notes');
                  }}
                  className="text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </header>

        {activeNote.coverImage && (
          <figure className="mb-8 m-0">
            <img
              src={activeNote.coverImage}
              alt={activeNote.title}
              loading="lazy"
              onClick={() => setLightboxImage({ url: activeNote.coverImage!, alt: activeNote.title })}
              className="w-full max-h-[460px] object-cover rounded-2xl border border-[var(--border-subtle)] cursor-pointer"
            />
          </figure>
        )}

        <div className="space-y-7 max-w-3xl">
          {activeNote.blocks.map((block) => {
            if (block.type === 'text') {
              return <MarkdownRenderer key={block.id} content={block.content} />;
            }
            if (block.type === 'image' && block.url) {
              return (
                <figure key={block.id} className="space-y-2 m-0">
                  <img
                    src={block.url}
                    alt={block.alt || block.caption || activeNote.title}
                    loading="lazy"
                    onClick={() =>
                      setLightboxImage({ url: block.url, caption: block.caption, alt: block.alt })
                    }
                    className="w-full max-h-[540px] object-contain rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] cursor-pointer"
                  />
                  {block.caption && (
                    <figcaption className="text-xs font-mono text-[var(--text-muted)] text-center">
                      {block.caption}
                    </figcaption>
                  )}
                </figure>
              );
            }
            if (block.type === 'code') {
              return (
                <CodeBlockView
                  key={block.id}
                  code={block.code}
                  language={block.language}
                  filename={block.filename}
                  description={block.description}
                />
              );
            }
            return null;
          })}
        </div>

        {lightboxImage && (
          <ImageLightbox
            url={lightboxImage.url}
            caption={lightboxImage.caption}
            alt={lightboxImage.alt}
            onClose={() => setLightboxImage(null)}
          />
        )}

        {editorOpen && canEdit && (
          <NoteEditorModal
            initialNote={editingNote}
            existingSlugs={notes.map((n) => n.slug)}
            onClose={() => {
              setEditorOpen(false);
              setEditingNote(null);
            }}
            onSaved={(savedSlug, savedStatus) => {
              setEditorOpen(false);
              setEditingNote(null);
              setStatusMessage(savedStatus === 'published' ? 'Note published.' : 'Draft saved.');
              if (savedSlug !== noteSlug) {
                navigate(`/notes/${savedSlug}`);
              }
            }}
          />
        )}

        <ConfirmDialog
          open={Boolean(noteToDelete)}
          title="Delete note?"
          message={`Permanently delete "${noteToDelete?.title || ''}"? This action cannot be undone.`}
          confirmLabel="Delete"
          isDestructive
          isBusy={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setNoteToDelete(null)}
        />
      </article>
    );
  }

  // Notes Index View (/notes)
  return (
    <div className="site-container pt-12 sm:pt-20 pb-14 sm:pb-16" aria-label="Notes Page">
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

          {/* Admin-only + Add Note button in upper-right area */}
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditingNote(null);
                setEditorOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-mono font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Note</span>
            </button>
          )}
        </div>

        <ScrollReveal variant="mask-up" delay={40} duration={650}>
          <span className="inline-block text-xs uppercase tracking-widest font-mono text-[var(--text-muted)] select-none mb-2">
            Knowledge & Perspectives
          </span>
        </ScrollReveal>

        <ScrollReveal variant="mask-up" delay={80} duration={700}>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.15]">
            Notes
          </h1>
        </ScrollReveal>
      </div>

      {loadError && <div className="mb-5"><ToastBanner type="error" message={loadError} onDismiss={() => setLoadError(null)} /></div>}
      {statusMessage && <div className="mb-5"><ToastBanner type="success" message={statusMessage} onDismiss={() => setStatusMessage(null)} /></div>}

      {/* Search, Category & Tag Filter (shown only when notes exist) */}
      {visibleNotes.length > 0 && (
        <div className="space-y-3 mb-8">
          <div className="relative max-w-md">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, categories, or tags..."
              aria-label="Search notes"
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)]"
            />
          </div>

          {categories.length > 2 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                    selectedCategory === cat
                      ? 'bg-[var(--text-primary)] text-[var(--bg-page)] font-medium'
                      : 'border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {allTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedTag('All')}
                className={`text-[11px] font-mono cursor-pointer transition-colors ${
                  selectedTag === 'All'
                    ? 'text-[var(--text-primary)] underline underline-offset-4'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                All tags
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag((prev) => (prev === tag ? 'All' : tag))}
                  className={`text-[11px] font-mono cursor-pointer transition-colors ${
                    selectedTag === tag
                      ? 'text-[var(--text-primary)] underline underline-offset-4 font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Notes Content / Preserved Empty State */}
      {loading ? (
        <p className="text-xs font-mono text-[var(--text-muted)]">Loading notes…</p>
      ) : visibleNotes.length === 0 ? (
        <ScrollReveal variant="fade-up" delay={140} duration={650}>
          <p className="text-sm sm:text-[15px] text-[var(--text-body)] leading-relaxed font-normal max-w-2xl">
            No notes added yet.
          </p>
        </ScrollReveal>
      ) : filteredNotes.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">No notes match your search or filter.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)] transition-colors overflow-hidden flex flex-col"
            >
              {note.coverImage && (
                <button
                  type="button"
                  onClick={() => navigate(`/notes/${note.slug}`)}
                  className="block w-full h-44 overflow-hidden cursor-pointer border-0 p-0 bg-[var(--accent-tint)]"
                >
                  <img
                    src={note.coverImage}
                    alt={note.title}
                    loading="lazy"
                    className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                  />
                </button>
              )}

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                    <span>{note.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDate(note.updatedAt)}</span>
                    {canEdit && note.status === 'draft' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-600 dark:text-amber-400">Draft</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/notes/${note.slug}`)}
                    className="text-left block w-full cursor-pointer bg-transparent border-0 p-0"
                  >
                    <h2 className="text-base sm:text-lg font-semibold tracking-tight text-[var(--text-primary)] hover:underline underline-offset-4 m-0">
                      {note.title}
                    </h2>
                  </button>

                  {note.shortDescription && (
                    <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed line-clamp-3 m-0">
                      {note.shortDescription}
                    </p>
                  )}

                  {note.tags && note.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
                      {note.tags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setSelectedTag(tag)}
                          className="text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => navigate(`/notes/${note.slug}`)}
                    className="text-xs font-mono text-[var(--text-primary)] hover:underline cursor-pointer"
                  >
                    Read Note →
                  </button>

                  {canEdit && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(note)}
                        aria-label={note.status === 'published' ? `Unpublish ${note.title}` : `Publish ${note.title}`}
                        title={note.status === 'published' ? 'Move to Drafts' : 'Publish'}
                        className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {note.status === 'published' ? (
                          <EyeOff className="w-3 h-3" />
                        ) : (
                          <Send className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNote(note);
                          setEditorOpen(true);
                        }}
                        aria-label={`Edit ${note.title}`}
                        className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoteToDelete(note)}
                        aria-label={`Delete ${note.title}`}
                        className="p-1.5 rounded-lg border border-red-500/20 text-red-500/80 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editorOpen && canEdit && (
        <NoteEditorModal
          initialNote={editingNote}
          existingSlugs={notes.map((n) => n.slug)}
          onClose={() => {
            setEditorOpen(false);
            setEditingNote(null);
          }}
          onSaved={(_slug, status) => {
            setEditorOpen(false);
            setEditingNote(null);
            setStatusMessage(status === 'published' ? 'Note published.' : 'Draft saved.');
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(noteToDelete)}
        title="Delete note?"
        message={`Permanently delete "${noteToDelete?.title || ''}"? This action cannot be undone.`}
        confirmLabel="Delete"
        isDestructive
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setNoteToDelete(null)}
      />
    </div>
  );
};
