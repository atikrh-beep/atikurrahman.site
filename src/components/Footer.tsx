import React from 'react';
import { FULL_NAME } from '../data/portfolioData.ts';
import { EndNote } from './EndNote.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';

export const Footer: React.FC = () => {
  const { activeRoute, navigate } = useRouter();
  const { isAdmin, isAdminHost } = useAuth();

  const handleRouteNavigate = (path: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(path);
  };

  const navLinkClass =
    'text-[9.5px] min-[375px]:text-[10.5px] sm:text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150 focus:outline-none focus-visible:underline whitespace-nowrap shrink-0';

  return (
    <footer className="site-container pt-6 sm:pt-8 pb-28">
      <EndNote />

      {/* Minimalist Horizontal Footer Bar */}
      <div className="mt-6 sm:mt-8 pt-5 border-t border-[var(--border-subtle)] flex flex-row items-center justify-between gap-2 sm:gap-4">
        <p className="font-normal text-[var(--text-muted)] tracking-tight text-[9.5px] min-[375px]:text-[10.5px] sm:text-xs leading-tight m-0 select-none whitespace-nowrap shrink-0">
          © 2026 {FULL_NAME}
        </p>

        <nav aria-label="Footer navigation" className="flex items-center gap-2 min-[375px]:gap-2.5 sm:gap-5 shrink-0">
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

      {isAdminHost && !isAdmin && (
        <div className="mt-3 flex justify-end">
          <a
            href="/admin"
            onClick={handleRouteNavigate('/admin')}
            className="text-[10px] font-mono text-[var(--text-muted)]/60 hover:text-[var(--text-primary)] transition-colors duration-150 focus:outline-none focus-visible:underline"
          >
            Admin sign in
          </a>
        </div>
      )}
    </footer>
  );
};
