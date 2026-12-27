import React, { useRef, useState } from 'react';
import { Upload, FileText, Trash2, RefreshCw } from 'lucide-react';
import { uploadAssetFile } from '../../services/cmsService.ts';
import { extractFriendlyFirebaseError } from '../../firebase.ts';
import { formatFileSize } from '../../utils/urlSafety.ts';

interface AssetUploadFieldProps {
  label: string;
  folderPath: string;
  kind: 'image' | 'pdf';
  url?: string;
  fileName?: string;
  fileSize?: number;
  onUploaded: (result: { url: string; storagePath: string; fileName: string; fileSize: number }) => void;
  onRemove?: () => void;
}

export const AssetUploadField: React.FC<AssetUploadFieldProps> = ({
  label,
  folderPath,
  kind,
  url,
  fileName,
  fileSize,
  onUploaded,
  onRemove,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const accept = kind === 'image' ? 'image/jpeg,image/png,image/webp,image/gif' : 'application/pdf';

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setProgress(0);
    setIsUploading(true);
    try {
      const res = await uploadAssetFile(folderPath, file, kind, (pct) => setProgress(pct));
      onUploaded(res);
    } catch (err) {
      setError(extractFriendlyFirebaseError(err));
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
        {label}
      </label>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFile}
        className="hidden"
      />

      {url ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col sm:flex-row sm:items-center gap-3">
          {kind === 'image' ? (
            <img
              src={url}
              alt={fileName || label}
              className="w-20 h-20 object-cover rounded-lg border border-[var(--border-subtle)] shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-tint)] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-[var(--text-primary)]" />
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-1">
            <p className="text-xs font-mono text-[var(--text-primary)] truncate m-0">
              {fileName || (kind === 'pdf' ? 'Uploaded PDF' : 'Uploaded Image')}
            </p>
            {fileSize ? (
              <p className="text-[11px] font-mono text-[var(--text-muted)] m-0 tabular-nums">
                {formatFileSize(fileSize)}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" />
              Replace
            </button>
            {onRemove && (
              <button
                type="button"
                disabled={isUploading}
                onClick={onRemove}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-500/25 text-[11px] font-mono text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                Remove
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className="w-full rounded-xl border border-dashed border-[var(--border-hover)] bg-[var(--accent-tint)] hover:bg-[var(--bg-surface)] transition-colors px-4 py-5 flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <Upload className="w-4 h-4 text-[var(--text-muted)]" />
          <span className="text-xs font-mono text-[var(--text-primary)]">
            {isUploading ? `Uploading… ${progress}%` : `Click to upload ${kind === 'pdf' ? 'PDF (max 10 MB)' : 'image (max 5 MB)'}`}
          </span>
          <span className="text-[11px] text-[var(--text-muted)]">
            {kind === 'pdf' ? 'Accepted: .pdf' : 'Accepted: JPEG, PNG, WebP, GIF'}
          </span>
        </button>
      )}

      {isUploading && (
        <div className="w-full h-1.5 rounded-full bg-[var(--accent-tint)] overflow-hidden">
          <div
            className="h-full bg-[var(--text-primary)] transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 m-0">{error}</p>
      )}
    </div>
  );
};
