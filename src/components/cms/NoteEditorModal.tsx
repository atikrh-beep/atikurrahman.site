import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Plus,
  Type,
  Image as ImageIcon,
  Code2,
  ArrowUp,
  ArrowDown,
  Trash2,
  Eye,
  Save,
  Send,
} from 'lucide-react';
import { ContentBlock, TextBlock, ImageBlock, CodeBlock } from '../../types/contentBlocks.ts';
import { NoteRecord, PublishStatus } from '../../types/cms.ts';
import { generateId, slugify, sanitizeUrl } from '../../utils/urlSafety.ts';
import { saveNote } from '../../services/cmsService.ts';
import { extractFriendlyFirebaseError } from '../../firebase.ts';
import { MarkdownToolbarEditor } from './MarkdownToolbarEditor.tsx';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';
import { CodeBlockView, CODE_LANGUAGES } from './CodeBlockView.tsx';
import { AssetUploadField } from './AssetUploadField.tsx';
import { ToastBanner } from './ToastBanner.tsx';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface NoteEditorModalProps {
  initialNote?: NoteRecord | null;
  existingSlugs?: string[];
  onClose: () => void;
  onSaved: (slug: string, status: PublishStatus) => void;
}

export const NoteEditorModal: React.FC<NoteEditorModalProps> = ({
  initialNote,
  existingSlugs = [],
  onClose,
  onSaved,
}) => {
  const isExisting = Boolean(initialNote);
  const [noteId] = useState(() => initialNote?.id || generateId('note'));
  const [title, setTitle] = useState(initialNote?.title || '');
  const [slug, setSlug] = useState(initialNote?.slug || '');
  const [slugTouched, setSlugTouched] = useState(Boolean(initialNote?.slug));
  const [shortDescription, setShortDescription] = useState(initialNote?.shortDescription || '');
  const [category, setCategory] = useState(initialNote?.category || 'Computer Science');
  const [tags, setTags] = useState<string[]>(initialNote?.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [coverImage, setCoverImage] = useState(initialNote?.coverImage || '');
  const [coverImagePath, setCoverImagePath] = useState(initialNote?.coverImagePath || '');
  const [blocks, setBlocks] = useState<ContentBlock[]>(
    initialNote?.blocks && initialNote.blocks.length > 0
      ? initialNote.blocks
      : [{ id: generateId('blk'), type: 'text', content: '' }]
  );
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const initialSnapshot = useMemo(
    () =>
      JSON.stringify({
        title: initialNote?.title || '',
        slug: initialNote?.slug || '',
        shortDescription: initialNote?.shortDescription || '',
        category: initialNote?.category || 'Computer Science',
        tags: initialNote?.tags || [],
        coverImage: initialNote?.coverImage || '',
        blocks: initialNote?.blocks || [{ id: blocks[0]?.id, type: 'text', content: '' }],
      }),
    []
  );

  const isDirty = useMemo(() => {
    const current = JSON.stringify({ title, slug, shortDescription, category, tags, coverImage, blocks });
    return current !== initialSnapshot;
  }, [title, slug, shortDescription, category, tags, coverImage, blocks, initialSnapshot]);

  const addTag = (raw: string) => {
    const cleaned = raw.trim().replace(/^#+/, '').slice(0, 40);
    if (!cleaned) return;
    setTags((prev) => {
      if (prev.length >= 20) return prev;
      if (prev.some((t) => t.toLowerCase() === cleaned.toLowerCase())) return prev;
      return [...prev, cleaned];
    });
    setTagInput('');
  };

  const removeTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugTouched) {
      setSlug(slugify(val));
    }
  };

  const addBlock = (type: 'text' | 'image' | 'code') => {
    if (type === 'text') {
      setBlocks((prev) => [...prev, { id: generateId('blk'), type: 'text', content: '' }]);
    } else if (type === 'image') {
      setBlocks((prev) => [
        ...prev,
        { id: generateId('blk'), type: 'image', url: '', caption: '', alt: '' },
      ]);
    } else {
      setBlocks((prev) => [
        ...prev,
        {
          id: generateId('blk'),
          type: 'code',
          code: '',
          language: 'cpp',
          filename: '',
          description: '',
        },
      ]);
    }
  };

  const updateBlock = (id: string, patch: Partial<ContentBlock>) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === id ? ({ ...b, ...patch } as ContentBlock) : b))
    );
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    setBlocks((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleAttemptClose = () => {
    if (isDirty && !isSaving) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showDiscardConfirm && !isSaving) {
        if (isDirty) {
          setShowDiscardConfirm(true);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isDirty, isSaving, showDiscardConfirm, onClose]);

  const handleSave = async (nextStatus: PublishStatus) => {
    setError(null);
    setSuccess(null);

    if (!title.trim()) {
      setError('Please enter a note title before saving.');
      return;
    }
    if (title.trim().length > 200) {
      setError('Note title must be 200 characters or fewer.');
      return;
    }
    if (shortDescription.trim().length > 600) {
      setError('Short description must be 600 characters or fewer.');
      return;
    }
    if ((category.trim() || 'General').length > 80) {
      setError('Category must be 80 characters or fewer.');
      return;
    }

    const finalSlug = slugify(slug || title);
    if (!/^[a-z0-9-]+$/.test(finalSlug)) {
      setError('URL slug can only contain lowercase letters, numbers, and hyphens.');
      return;
    }
    const normalizedExisting = existingSlugs
      .filter((s) => s !== initialNote?.slug)
      .map((s) => s.toLowerCase());
    if (normalizedExisting.includes(finalSlug.toLowerCase())) {
      setError(`Another note already uses the URL slug "/notes/${finalSlug}". Choose a unique slug.`);
      return;
    }

    if (coverImage.trim() && !sanitizeUrl(coverImage)) {
      setError('Cover image URL must start with https://, http://, or /.');
      return;
    }

    const invalidImgBlock = blocks.find(
      (b) => b.type === 'image' && (b as ImageBlock).url.trim() && !sanitizeUrl((b as ImageBlock).url)
    );
    if (invalidImgBlock) {
      setError('One of the image blocks has an invalid URL. Use https://, http://, or upload a file.');
      return;
    }

    setIsSaving(true);
    try {
      await saveNote(
        {
          id: noteId,
          slug: finalSlug,
          title: title.trim(),
          shortDescription: shortDescription.trim(),
          category: category.trim() || 'General',
          tags,
          coverImage: coverImage || undefined,
          coverImagePath: coverImagePath || undefined,
          blocks,
          status: nextStatus,
        },
        isExisting,
        nextStatus
      );
      setSuccess(nextStatus === 'published' ? 'Note published.' : 'Draft saved.');
      onSaved(finalSlug, nextStatus);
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
      aria-label={isExisting ? 'Edit Note' : 'New Note'}
      className="fixed inset-0 z-[99950] flex items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-4xl flex flex-col sm:rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[var(--text-primary)] tracking-tight truncate m-0">
              {isExisting ? 'Edit Note' : 'New Note'}
            </h2>
            <p className="text-[11px] font-mono text-[var(--text-muted)] truncate m-0">
              /notes/{slugify(slug || title || 'untitled')}
              {initialNote ? ` · ${initialNote.status}` : ' · draft'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]">
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                  mode === 'edit'
                    ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Editor
              </button>
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                  mode === 'preview'
                    ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Eye className="w-3 h-3" />
                Preview
              </button>
            </div>
            <button
              type="button"
              onClick={handleAttemptClose}
              aria-label="Close editor"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {error && <ToastBanner type="error" message={error} onDismiss={() => setError(null)} />}
          {success && <ToastBanner type="success" message={success} onDismiss={() => setSuccess(null)} />}

          {mode === 'preview' ? (
            <article className="space-y-6 max-w-2xl mx-auto py-2">
              <div className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
                <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)] m-0">
                  {category || 'General'} · Preview
                </p>
                <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-tight m-0">
                  {title || 'Untitled Note'}
                </h1>
                {shortDescription && (
                  <p className="text-sm sm:text-base text-[var(--text-body)] leading-relaxed m-0">
                    {shortDescription}
                  </p>
                )}
                {tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="text-[11px] font-mono text-[var(--text-muted)]"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {coverImage && (
                <img
                  src={coverImage}
                  alt={title}
                  className="w-full max-h-[380px] object-cover rounded-xl border border-[var(--border-subtle)]"
                />
              )}

              <div className="space-y-6">
                {blocks.map((block) => {
                  if (block.type === 'text') {
                    return <MarkdownRenderer key={block.id} content={block.content} />;
                  }
                  if (block.type === 'image' && block.url) {
                    return (
                      <figure key={block.id} className="space-y-2 m-0">
                        <img
                          src={block.url}
                          alt={block.alt || block.caption || 'Note image'}
                          className="w-full max-h-[480px] object-contain rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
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
            </article>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Enter note title"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--border-hover)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    URL Slug
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(slugify(e.target.value));
                    }}
                    placeholder="my-note-slug"
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Category
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Algorithms, Java, Systems"
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Tags ({tags.length}/20)
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          aria-label={`Remove tag ${tag}`}
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          addTag(tagInput);
                        }
                      }}
                      placeholder="Type a tag and press Enter (e.g. algorithms, c++)"
                      className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--border-hover)]"
                    />
                    <button
                      type="button"
                      onClick={() => addTag(tagInput)}
                      className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap"
                    >
                      Add tag
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Short Description
                  </label>
                  <textarea
                    rows={2}
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    placeholder="Concise summary shown on the Notes list card"
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 resize-y focus:outline-none focus:border-[var(--border-hover)]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <AssetUploadField
                    label="Cover Image (Optional)"
                    folderPath={`notes/${noteId}`}
                    kind="image"
                    url={coverImage}
                    onUploaded={(res) => {
                      setCoverImage(res.url);
                      setCoverImagePath(res.storagePath);
                    }}
                    onRemove={() => {
                      setCoverImage('');
                      setCoverImagePath('');
                    }}
                  />
                </div>
              </div>

              {/* Content Blocks */}
              <div className="space-y-4 pt-3 border-t border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Content Blocks ({blocks.length})
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => addBlock('text')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <Type className="w-3 h-3" />
                      Text
                    </button>
                    <button
                      type="button"
                      onClick={() => addBlock('image')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <ImageIcon className="w-3 h-3" />
                      Image
                    </button>
                    <button
                      type="button"
                      onClick={() => addBlock('code')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <Code2 className="w-3 h-3" />
                      Code
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {blocks.map((block, idx) => (
                    <div
                      key={block.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                          {idx + 1}. {block.type}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveBlock(idx, -1)}
                            aria-label="Move block up"
                            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === blocks.length - 1}
                            onClick={() => moveBlock(idx, 1)}
                            aria-label="Move block down"
                            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeBlock(block.id)}
                            aria-label="Remove block"
                            className="p-1 rounded text-red-500/80 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {block.type === 'text' && (
                        <MarkdownToolbarEditor
                          value={(block as TextBlock).content}
                          onChange={(val) => updateBlock(block.id, { content: val })}
                          rows={6}
                        />
                      )}

                      {block.type === 'image' && (
                        <div className="space-y-3">
                          <AssetUploadField
                            label="Photograph"
                            folderPath={`notes/${noteId}`}
                            kind="image"
                            url={(block as ImageBlock).url}
                            onUploaded={(res) => updateBlock(block.id, { url: res.url })}
                            onRemove={() => updateBlock(block.id, { url: '' })}
                          />
                          <input
                            type="url"
                            value={(block as ImageBlock).url || ''}
                            onChange={(e) => updateBlock(block.id, { url: e.target.value })}
                            placeholder="Or paste an image URL (https://...)"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--border-hover)]"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              type="text"
                              value={(block as ImageBlock).caption || ''}
                              onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                              placeholder="Image caption"
                              className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
                            />
                            <input
                              type="text"
                              value={(block as ImageBlock).alt || ''}
                              onChange={(e) => updateBlock(block.id, { alt: e.target.value })}
                              placeholder="Alternative text (accessibility)"
                              className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
                            />
                          </div>
                        </div>
                      )}

                      {block.type === 'code' && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <select
                              value={(block as CodeBlock).language || 'cpp'}
                              onChange={(e) => updateBlock(block.id, { language: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
                            >
                              {CODE_LANGUAGES.map((lang) => (
                                <option key={lang} value={lang}>
                                  {lang}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={(block as CodeBlock).filename || ''}
                              onChange={(e) => updateBlock(block.id, { filename: e.target.value })}
                              placeholder="Filename (e.g. dijkstra.cpp)"
                              className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
                            />
                          </div>
                          <input
                            type="text"
                            value={(block as CodeBlock).description || ''}
                            onChange={(e) => updateBlock(block.id, { description: e.target.value })}
                            placeholder="Short description of this code snippet"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
                          />
                          <textarea
                            rows={8}
                            value={(block as CodeBlock).code}
                            onChange={(e) => updateBlock(block.id, { code: e.target.value })}
                            placeholder="Paste or write code here..."
                            spellCheck={false}
                            className="w-full px-3.5 py-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs sm:text-[13px] font-mono text-[var(--text-primary)] leading-relaxed resize-y focus:outline-none focus:border-[var(--border-hover)]"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleAttemptClose}
            className="px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex flex-wrap items-center gap-2">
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
              {isSaving ? 'Saving…' : initialNote?.status === 'published' ? 'Update Published' : 'Publish'}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={showDiscardConfirm}
        title="Discard unsaved changes?"
        message="You have unsaved edits in this note. Closing now will lose those changes."
        confirmLabel="Discard"
        isDestructive
        onConfirm={() => {
          setShowDiscardConfirm(false);
          onClose();
        }}
        onCancel={() => setShowDiscardConfirm(false)}
      />
    </div>
  );
};
