import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export const CODE_LANGUAGES = [
  'cpp',
  'c',
  'arduino',
  'java',
  'python',
  'typescript',
  'javascript',
  'json',
  'bash',
  'html',
  'css',
  'plaintext',
] as const;

interface CodeBlockViewProps {
  code: string;
  language?: string;
  filename?: string;
  description?: string;
}

const KEYWORDS = new Set([
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'return',
  'const', 'let', 'var', 'function', 'class', 'struct', 'enum', 'interface', 'type',
  'import', 'export', 'from', 'default', 'async', 'await', 'try', 'catch', 'finally',
  'throw', 'new', 'this', 'super', 'extends', 'implements', 'public', 'private',
  'protected', 'static', 'void', 'int', 'float', 'double', 'char', 'bool', 'boolean',
  'string', 'String', 'auto', 'long', 'short', 'unsigned', 'signed', 'true', 'false',
  'null', 'nullptr', 'None', 'True', 'False', 'def', 'elif', 'lambda', 'with', 'as',
  'in', 'is', 'not', 'and', 'or', 'pass', 'yield', 'final', 'override', 'virtual',
  'template', 'typename', 'namespace', 'using', 'include', 'define', 'setup', 'loop',
  'pinMode', 'digitalWrite', 'digitalRead', 'analogWrite', 'analogRead', 'delay',
]);

function highlightLine(line: string, language: string, lineKey: string): React.ReactNode[] {
  if (language === 'plaintext') return [line];

  const tokens: React.ReactNode[] = [];
  const regex =
    /(\/\/.*$|#.*$|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = regex.exec(line)) !== null) {
    if (m.index > last) {
      tokens.push(line.slice(last, m.index));
    }
    const tok = m[0];
    const k = `${lineKey}-${idx++}`;

    if (tok.startsWith('//') || tok.startsWith('/*') || (tok.startsWith('#') && ['python', 'bash', 'c', 'cpp', 'arduino'].includes(language))) {
      tokens.push(
        <span key={k} className="text-[var(--text-muted)] italic">
          {tok}
        </span>
      );
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
      tokens.push(
        <span key={k} className="text-emerald-600 dark:text-emerald-400">
          {tok}
        </span>
      );
    } else if (/^\d/.test(tok)) {
      tokens.push(
        <span key={k} className="text-amber-600 dark:text-amber-400">
          {tok}
        </span>
      );
    } else if (KEYWORDS.has(tok)) {
      tokens.push(
        <span key={k} className="text-sky-600 dark:text-sky-400 font-medium">
          {tok}
        </span>
      );
    } else {
      tokens.push(tok);
    }
    last = regex.lastIndex;
  }

  if (last < line.length) {
    tokens.push(line.slice(last));
  }
  return tokens;
}

export const CodeBlockView: React.FC<CodeBlockViewProps> = ({
  code,
  language = 'cpp',
  filename,
  description,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const normalizedLang = (language || 'plaintext').toLowerCase();
  const lines = (code || '').replace(/\r\n/g, '\n').split('\n');

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] bg-[var(--accent-tint)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-mono text-[var(--text-primary)] truncate">
            {filename || `snippet.${normalizedLang === 'plaintext' ? 'txt' : normalizedLang}`}
          </span>
          <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
            · {normalizedLang}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          aria-label="Copy code"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>

      {description && (
        <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)] leading-relaxed">
          {description}
        </div>
      )}

      <pre className="p-3.5 sm:p-4 overflow-x-auto text-xs sm:text-[13px] font-mono leading-relaxed text-[var(--text-primary)] m-0 tabular-nums">
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="table-row">
              <span className="table-cell pr-4 text-right text-[var(--text-muted)]/55 select-none w-7">
                {idx + 1}
              </span>
              <span className="table-cell whitespace-pre">
                {highlightLine(line, normalizedLang, `ln-${idx}`)}
              </span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
};
