import React from 'react';
import { LogOut, Pencil } from 'lucide-react';
import { DhakaTimeThemeControl } from './DhakaTimeThemeControl.tsx';
import { ScrollReveal } from './ScrollReveal.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';

interface SiteHeaderProps {
  onNavigateHome?: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

export const SiteHeader: React.FC<SiteHeaderProps> = ({ 
  theme,
  onToggleTheme,
}) => {
  const { navigate } = useRouter();
  const { isAdmin, isAdminHost, editMode, toggleEditMode, signOut } = useAuth();
  const showAdminControls = isAdminHost && isAdmin;

  return (
    <header
      className={`relative site-container pt-8 sm:pt-10 flex items-center gap-3 ${
        showAdminControls ? 'justify-between flex-wrap' : 'justify-end'
      }`}
    >
      {showAdminControls && (
        <div
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-mono text-[var(--text-muted)]"
          role="region"
          aria-label="Administrator controls"
        >
          <button
            type="button"
            role="switch"
            aria-checked={editMode}
            onClick={toggleEditMode}
            className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--text-primary)] focus:outline-none focus-visible:underline"
          >
            <Pencil className="w-3 h-3" aria-hidden="true" />
            <span>Edit mode</span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                editMode ? 'bg-[var(--text-primary)]' : 'bg-[var(--border-hover)]'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full bg-[var(--bg-page)] transition-transform ${
                  editMode ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>

          <span className="h-3 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            Admin
          </button>

          <button
            type="button"
            onClick={signOut}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <LogOut className="w-3 h-3" aria-hidden="true" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      )}

      {/* Top-Right Dhaka Time & Theme Switch locked to master container */}
      <ScrollReveal variant="fade-up" delay={60} duration={650}>
        <DhakaTimeThemeControl
          theme={theme}
          onToggleTheme={onToggleTheme}
        />
      </ScrollReveal>
    </header>
  );
};
