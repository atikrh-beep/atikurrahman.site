import React from 'react';
import { FULL_NAME } from '../data/portfolioData.ts';
import { EndNote } from './EndNote.tsx';
import { useRouter } from '../context/RouterContext.tsx';

export const Footer: React.FC = () => {
  const { activeRoute, navigate } = useRouter();

  const handleRouteNavigate = (path: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(path);
  };

  const navLinkClass =
    'text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150 focus:outline-none focus-visible:underline';

  return (
    <footer className="site-container pt-6 sm:pt-8 pb-28">
      <EndNote />

      {/* Minimalist Horizontal Footer Bar */}
      <div className="mt-6 sm:mt-8 pt-5 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="font-normal text-[var(--text-muted)] tracking-tight text-xs leading-tight m-0 select-none">
          © 2026 {FULL_NAME}
        </p>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4 sm:gap-5">
          <a
            href="/"
            onClick={handleRouteNavigate('/')}
            aria-current={activeRoute === 'home' ? 'page' : undefined}
            className={navLinkClass}
          >
            Home
          </a>
          <a
            href="/notes"
            onClick={handleRouteNavigate('/notes')}
            aria-current={activeRoute === 'notes' ? 'page' : undefined}
            className={navLinkClass}
          >
            Notes
          </a>
          <a
            href="/code"
            onClick={handleRouteNavigate('/code')}
            aria-current={activeRoute === 'code' ? 'page' : undefined}
            className={navLinkClass}
          >
            Programming
          </a>
          <a
            href="/rss.xml"
            target="_blank"
            rel="noopener noreferrer"
            className={navLinkClass}
          >
            RSS
          </a>
        </nav>
      </div>
    </footer>
  );
};
