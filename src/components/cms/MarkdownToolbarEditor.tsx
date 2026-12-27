import React, { useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Link2,
  Code,
  Quote,
  Eye,
  PenLine,
} from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';

interface MarkdownToolbarEditorProps {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  rows?: number;
  label?: string;
}

export const MarkdownToolbarEditor: React.FC<MarkdownToolbarEditorProps> = ({
  value,
  onChange,
  placeholder = 'Write using the formatting toolbar or Markdown...',
  rows = 6,
  label,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<'write' | 'preview'>('write');

  const applyWrap = (before: string, after: string, fallbackText: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || fallbackText;
    const next = value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const applyLinePrefix = (prefix: string, fallbackText: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const selected = value.slice(lineStart, end);
    if (!selected) {
      const next = value.slice(0, start) + `${prefix}${fallbackText}` + value.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + prefix.length, start + prefix.length + fallbackText.length);
      });
      return;
    }
    const updated = selected
      .split('\n')
      .map((l) => (l.trim() ? `${prefix}${l}` : l))
      .join('\n');
    const next = value.slice(0, lineStart) + updated + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
    });
  };

  const tools = [
    { icon: <Heading2 className="w-3.5 h-3.5" />, label: 'Heading 2', action: () => applyLinePrefix('## ', 'Heading') },
    { icon: <Heading3 className="w-3.5 h-3.5" />, label: 'Heading 3', action: () => applyLinePrefix('### ', 'Subheading') },
    { icon: <Bold className="w-3.5 h-3.5" />, label: 'Bold', action: () => applyWrap('**', '**', 'bold text') },
    { icon: <Italic className="w-3.5 h-3.5" />, label: 'Italic', action: () => applyWrap('*', '*', 'italic text') },
    { icon: <Code className="w-3.5 h-3.5" />, label: 'Inline code', action: () => applyWrap('`', '`', 'code') },
    { icon: <List className="w-3.5 h-3.5" />, label: 'Bullet list', action: () => applyLinePrefix('- ', 'List item') },
    { icon: <ListOrdered className="w-3.5 h-3.5" />, label: 'Numbered list', action: () => applyLinePrefix('1. ', 'List item') },
    { icon: <Quote className="w-3.5 h-3.5" />, label: 'Blockquote', action: () => applyLinePrefix('> ', 'Quote') },
    { icon: <Link2 className="w-3.5 h-3.5" />, label: 'Link', action: () => applyWrap('[', '](https://example.com)', 'link text') },
  ];

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
          {label}
        </label>
      )}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden focus-within:border-[var(--border-hover)] transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--accent-tint)]">
          <div className="flex flex-wrap items-center gap-0.5">
            {tools.map((tool) => (
              <button
                key={tool.label}
                type="button"
                title={tool.label}
                aria-label={tool.label}
                disabled={mode === 'preview'}
                onClick={tool.action}
                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-40 transition-colors cursor-pointer"
              >
                {tool.icon}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => setMode('write')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'write'
                  ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <PenLine className="w-3 h-3" />
              Write
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'preview'
                  ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Eye className="w-3 h-3" />
              Preview
            </button>
          </div>
        </div>

        {mode === 'write' ? (
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            rows={rows}
            className="w-full px-3.5 py-3 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 leading-relaxed font-sans resize-y focus:outline-none"
          />
        ) : (
          <div className="min-h-[140px] px-4 py-3">
            {value.trim() ? (
              <MarkdownRenderer content={value} />
            ) : (
              <p className="text-xs font-mono text-[var(--text-muted)] m-0">Nothing to preview yet.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
