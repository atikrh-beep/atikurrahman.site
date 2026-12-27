import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  LogOut,
  ArrowRight,
  Clipboard,
  Cpu,
  Award,
  FileText,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import { ADMIN_EMAIL } from '../firebase.ts';
import {
  subscribeNotes,
  subscribeRoboticsProjects,
  subscribeAchievements,
  subscribeResume,
} from '../services/cmsService.ts';
import { ToastBanner } from './cms/ToastBanner.tsx';
import { ResumeRecord } from '../types/cms.ts';

export const AdminPage: React.FC = () => {
  const { user, authReady, isAdminHost, isAdmin, authError, isSigningIn, signInWithGoogle, signOut, clearAuthError } = useAuth();
  const { navigate } = useRouter();

  const [counts, setCounts] = useState({
    notesPublished: 0,
    notesDraft: 0,
    projectsPublished: 0,
    projectsDraft: 0,
    achievementsPublished: 0,
    achievementsDraft: 0,
  });
  const [resume, setResume] = useState<ResumeRecord | null>(null);

  useEffect(() => {
    if (!isAdminHost || !authReady || !isAdmin) return;

    const unsubNotes = subscribeNotes(true, (list) => {
      setCounts((prev) => ({
        ...prev,
        notesPublished: list.filter((n) => n.status === 'published').length,
        notesDraft: list.filter((n) => n.status === 'draft').length,
      }));
    });
    const unsubRobotics = subscribeRoboticsProjects(true, (list) => {
      setCounts((prev) => ({
        ...prev,
        projectsPublished: list.filter((p) => p.status === 'published').length,
        projectsDraft: list.filter((p) => p.status === 'draft').length,
      }));
    });
    const unsubAchievements = subscribeAchievements(true, (list) => {
      setCounts((prev) => ({
        ...prev,
        achievementsPublished: list.filter((a) => a.status === 'published').length,
        achievementsDraft: list.filter((a) => a.status === 'draft').length,
      }));
    });
    const unsubResume = subscribeResume(true, (r) => setResume(r));

    return () => {
      unsubNotes();
      unsubRobotics();
      unsubAchievements();
      unsubResume();
    };
  }, [isAdminHost, authReady, isAdmin]);

  if (!isAdminHost) {
    return null;
  }

  if (!authReady) {
    return (
      <div className="site-container pt-16 sm:pt-24 pb-20">
        <p className="text-xs font-mono text-[var(--text-muted)]">Checking authentication…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="site-container pt-12 sm:pt-20 pb-20">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Home
        </button>

        <div className="max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5">
            <span className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              Private Access
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Administrator Sign In
            </h1>
            <p className="text-sm text-[var(--text-body)] leading-relaxed m-0">
              Sign in with the authorized Google account to manage notes, IoT &amp; Robotics projects, certificates, and your resume.
            </p>
          </div>

          {authError && (
            <ToastBanner type="error" message={authError} onDismiss={clearAuthError} />
          )}

          <button
            type="button"
            disabled={isSigningIn}
            onClick={signInWithGoogle}
            className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-page)] text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.8 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.46ZM12 22c2.76 0 5.08-.91 6.77-2.47l-3.3-2.56c-.92.62-2.1.98-3.47.98-2.67 0-4.93-1.8-5.74-4.22H2.85v2.64A10.22 10.22 0 0 0 12 22ZM6.26 13.73a6.14 6.14 0 0 1 0-3.9V7.19H2.85a10.22 10.22 0 0 0 0 9.18l3.41-2.64ZM12 5.6c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.56 14.76 1.55 12 1.55A10.22 10.22 0 0 0 2.85 7.19l3.41 2.64C7.07 7.4 9.33 5.6 12 5.6Z"
              />
            </svg>
            <span>{isSigningIn ? 'Signing in…' : 'Continue with Google'}</span>
          </button>

          <div className="space-y-2 pt-1 border-t border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)] leading-relaxed">
            <p className="m-0">
              Authorized account enforced by Firebase Security Rules ({ADMIN_EMAIL}, verified email).
            </p>
            {typeof window !== 'undefined' && (
              <p className="m-0 break-all">
                Current host: <span className="text-[var(--text-primary)]">{window.location.hostname}</span>
              </p>
            )}
            <p className="m-0">
              If popups are blocked in the preview frame, allow popups or open the app URL in a new tab.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const sections = [
    {
      title: 'Notes',
      description: 'Write and publish structured Markdown notes, images, and syntax-highlighted code blocks.',
      path: '/notes',
      icon: <Clipboard className="w-4 h-4" />,
      stat: `${counts.notesPublished} published · ${counts.notesDraft} draft`,
    },
    {
      title: 'IoT & Robotics',
      description: 'Document hardware builds, configure component pin connections, and preview live SVG diagrams.',
      path: '/robotics',
      icon: <Cpu className="w-4 h-4" />,
      stat: `${counts.projectsPublished} published · ${counts.projectsDraft} draft`,
    },
    {
      title: 'Achievements & Certificates',
      description: 'Upload verified competition awards, certificates (image/PDF), and verification links.',
      path: '/achievements',
      icon: <Award className="w-4 h-4" />,
      stat: `${counts.achievementsPublished} published · ${counts.achievementsDraft} draft`,
    },
    {
      title: 'Resume',
      description: 'Upload, replace, preview, and publish your latest PDF resume with version metadata.',
      path: '/resume',
      icon: <FileText className="w-4 h-4" />,
      stat: resume ? `${resume.version} · ${resume.status}` : 'No resume uploaded',
    },
  ];

  return (
    <div className="site-container pt-12 sm:pt-16 pb-20 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified Administrator Session</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Content Management
          </h1>
          <p className="text-xs font-mono text-[var(--text-muted)] m-0">
            Signed in as {user?.email || ADMIN_EMAIL}
          </p>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {authError && (
        <ToastBanner type="error" message={authError} onDismiss={clearAuthError} />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {sections.map((section) => (
          <button
            key={section.path}
            type="button"
            onClick={() => navigate(section.path)}
            className="text-left p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)] transition-colors space-y-3 cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                {section.icon}
                <h2 className="text-base font-semibold tracking-tight m-0">{section.title}</h2>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:translate-x-0.5 transition-transform" />
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed m-0">
              {section.description}
            </p>
            <p className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums m-0">
              {section.stat}
            </p>
          </button>
        ))}
      </div>

      <p className="text-xs text-[var(--text-muted)] leading-relaxed max-w-2xl m-0">
        While signed in, contextual <strong>+ Add Note</strong>, <strong>+ Add Project</strong>, <strong>+ Add Achievement</strong>, <strong>Edit</strong>, <strong>Publish</strong>, and <strong>Delete</strong> controls appear directly on Notes, IoT &amp; Robotics, Achievements &amp; Certificates, Resume, and your Hero profile photo. Public visitors never see these controls.
      </p>
    </div>
  );
};
