import React from 'react';
import { sanitizeUrl } from '../../utils/urlSafety.ts';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

/**
 * Pure-React structured Markdown renderer.
 * Supports headings, paragraphs, bold, italic, inline code, safe links,
 * unordered & ordered lists, blockquotes, and horizontal rules without raw HTML injection.
 */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\n]+\*|_[^_\n]+_)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${partIdx++}`;

    if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (linkMatch) {
        const [, label, rawUrl] = linkMatch;
        const safeHref = sanitizeUrl(rawUrl);
        if (safeHref) {
          const isExternal = safeHref.startsWith('http://') || safeHref.startsWith('https://');
          nodes.push(
            <a
              key={key}
              href={safeHref}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              className="text-[var(--text-primary)] underline decoration-[var(--border-hover)] underline-offset-4 hover:decoration-[var(--text-primary)] transition-colors"
            >
              {label}
            </a>
          );
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--text-primary)]">
          {renderInline(token.slice(2, -2), key)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded bg-[var(--accent-tint)] border border-[var(--border-subtle)] text-[0.88em] font-mono text-[var(--text-primary)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      nodes.push(
        <em key={key} className="italic">
          {renderInline(token.slice(1, -1), key)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  className = '',
}) => {
  if (!content || !content.trim()) {
    return null;
  }

  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      elements.push(
        <hr key={`hr-${i}`} className="border-0 border-t border-[var(--border-subtle)] my-4" />
      );
      i++;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level === 1) {
        elements.push(
          <h2
            key={`h1-${i}`}
            className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] pt-3 pb-1 border-b border-[var(--border-subtle)]"
          >
            {renderInline(text, `h1-${i}`)}
          </h2>
        );
      } else if (level === 2) {
        elements.push(
          <h3
            key={`h2-${i}`}
            className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] pt-2"
          >
            {renderInline(text, `h2-${i}`)}
          </h3>
        );
      } else {
        elements.push(
          <h4
            key={`h3-${i}`}
            className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-primary)] pt-1"
          >
            {renderInline(text, `h3-${i}`)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      elements.push(
        <blockquote
          key={`bq-${i}`}
          className="px-4 py-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-tint)] text-sm text-[var(--text-body)] italic space-y-1"
        >
          {quoteLines.map((q, qi) => (
            <p key={qi} className="m-0">
              {renderInline(q, `bq-${i}-${qi}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="list-disc pl-5 space-y-1.5 text-sm sm:text-[15px] text-[var(--text-body)]">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, `ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={`ol-${i}`} className="list-decimal pl-5 space-y-1.5 text-sm sm:text-[15px] text-[var(--text-body)]">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, `ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (combine consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|>\s?|[-*+]\s+|\d+\.\s+|(-{3,}|\*{3,}|_{3,})$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    elements.push(
      <p key={`p-${i}`} className="text-sm sm:text-[15px] text-[var(--text-body)] leading-[1.75] m-0">
        {renderInline(paraLines.join(' '), `p-${i}`)}
      </p>
    );
  }

  return <div className={`space-y-3.5 break-words ${className}`}>{elements}</div>;
};
