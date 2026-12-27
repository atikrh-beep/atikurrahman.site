import React, { useEffect } from 'react';
import { ExternalLink, Download, X } from 'lucide-react';
import { sanitizeUrl } from '../../utils/urlSafety.ts';

interface PdfViewerModalProps {
  url: string | null;
  title?: string;
  fileName?: string;
  onClose: () => void;
}

export const PdfViewerModal: React.FC<PdfViewerModalProps> = ({
  url,
  title = 'PDF Document',
  fileName,
  onClose,
}) => {
  const safeUrl = sanitizeUrl(url);

  useEffect(() => {
    if (!safeUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [safeUrl, onClose]);

  if (!safeUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[99995] flex flex-col bg-black/85 backdrop-blur-md p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl mx-auto flex-1 flex flex-col rounded-2xl border border-white/10 bg-[var(--bg-page)] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 bg-[var(--bg-surface)]">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate m-0">
              {title}
            </h3>
            {fileName && (
              <p className="text-[11px] font-mono text-[var(--text-muted)] truncate m-0">
                {fileName}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Open</span>
            </a>
            <a
              href={safeUrl}
              download={fileName || true}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF viewer"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <iframe
          src={safeUrl}
          title={title}
          className="w-full flex-1 bg-white border-0"
        />
      </div>
    </div>
  );
};
