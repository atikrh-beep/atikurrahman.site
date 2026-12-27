import React, { useEffect, useMemo, useState } from 'react';
import { Plus, ArrowLeft, Pencil, Trash2, EyeOff, Send, Search } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import { RoboticsProjectRecord } from '../types/cms.ts';
import {
  subscribeRoboticsProjects,
  saveRoboticsProject,
  deleteRoboticsProject,
} from '../services/cmsService.ts';
import { extractFriendlyFirebaseError } from '../firebase.ts';
import { RoboticsProjectViewer } from './robotics/RoboticsProjectViewer.tsx';
import { RoboticsEditorModal } from './robotics/RoboticsEditorModal.tsx';
import { ConfirmDialog } from './cms/ConfirmDialog.tsx';
import { ToastBanner } from './cms/ToastBanner.tsx';

interface RoboticsPageProps {
  onBackToHome?: () => void;
  onSelectProject?: (slug: string) => void;
}

export const RoboticsPage: React.FC<RoboticsPageProps> = ({ onBackToHome }) => {
  const { isAdmin, editMode, authReady } = useAuth();
  const canEdit = isAdmin && editMode;
  const { roboticsSlug, navigate } = useRouter();

  const [projects, setProjects] = useState<RoboticsProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<RoboticsProjectRecord | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<RoboticsProjectRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    setLoading(true);
    setLoadError(null);
    const unsub = subscribeRoboticsProjects(
      isAdmin,
      (list) => {
        setProjects(list);
        setLoading(false);
      },
      (err) => {
        setLoadError(extractFriendlyFirebaseError(err));
        setLoading(false);
      }
    );
    return () => unsub();
  }, [authReady, isAdmin]);

  const visibleProjects = useMemo(
    () => projects.filter((p) => canEdit || p.status === 'published'),
    [projects, canEdit]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    visibleProjects.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['All', ...Array.from(set).sort()];
  }, [visibleProjects]);

  const statuses = useMemo(() => {
    const set = new Set<string>();
    visibleProjects.forEach((p) => {
      if (p.projectStatus) set.add(p.projectStatus);
    });
    return ['All', ...Array.from(set)];
  }, [visibleProjects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleProjects.filter((project) => {
      if (selectedCategory !== 'All' && project.category !== selectedCategory) return false;
      if (selectedStatus !== 'All' && project.projectStatus !== selectedStatus) return false;
      if (!q) return true;
      return (
        project.title.toLowerCase().includes(q) ||
        project.category.toLowerCase().includes(q) ||
        project.shortDescription.toLowerCase().includes(q) ||
        project.projectStatus.toLowerCase().includes(q) ||
        project.components.some(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (c.manufacturerModel || '').toLowerCase().includes(q) ||
            (c.protocol || '').toLowerCase().includes(q)
        )
      );
    });
  }, [visibleProjects, searchQuery, selectedCategory, selectedStatus]);

  const activeProject = useMemo(() => {
    if (!roboticsSlug) return null;
    return visibleProjects.find((p) => p.slug === roboticsSlug) || null;
  }, [visibleProjects, roboticsSlug]);

  const handleTogglePublish = async (project: RoboticsProjectRecord) => {
    setLoadError(null);
    const nextStatus = project.status === 'published' ? 'draft' : 'published';
    try {
      await saveRoboticsProject(project, true, nextStatus);
      setStatusMessage(
        nextStatus === 'published'
          ? `"${project.title}" is now published.`
          : `"${project.title}" moved to drafts.`
      );
    } catch (err) {
      setLoadError(extractFriendlyFirebaseError(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;
    setIsDeleting(true);
    setLoadError(null);
    try {
      const paths: string[] = [];
      if (projectToDelete.thumbnailPath) paths.push(projectToDelete.thumbnailPath);
      projectToDelete.gallery?.forEach((g) => g.storagePath && paths.push(g.storagePath));
      projectToDelete.components.forEach((c) => c.photoPath && paths.push(c.photoPath));
      await deleteRoboticsProject(projectToDelete.id, paths);
      setStatusMessage(`Deleted "${projectToDelete.title}".`);
      if (roboticsSlug === projectToDelete.slug) navigate('/robotics');
      setProjectToDelete(null);
    } catch (err) {
      setLoadError(extractFriendlyFirebaseError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  // Individual Project Documentation View (/robotics/:slug)
  if (roboticsSlug) {
    if (loading) {
      return (
        <div className="site-container pt-12 sm:pt-20 pb-16">
          <p className="text-xs font-mono text-[var(--text-muted)]">Loading project…</p>
        </div>
      );
    }

    if (!activeProject) {
      return (
        <div className="site-container pt-12 sm:pt-20 pb-16 space-y-4">
          <button
            type="button"
            onClick={() => navigate('/robotics')}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to IoT &amp; Robotics
          </button>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Project not found</h1>
          <p className="text-sm text-[var(--text-body)] m-0">
            This project may not be published yet or may have been removed.
          </p>
        </div>
      );
    }

    return (
      <div className="site-container pt-12 sm:pt-20 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
          <button
            type="button"
            onClick={() => navigate('/robotics')}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to IoT &amp; Robotics
          </button>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleTogglePublish(activeProject)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
              >
                {activeProject.status === 'published' ? (
                  <>
                    <EyeOff className="w-3 h-3" /> Unpublish
                  </>
                ) : (
                  <>
                    <Send className="w-3 h-3" /> Publish
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingProject(activeProject);
                  setEditorOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
              <button
                type="button"
                onClick={() => setProjectToDelete(activeProject)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/25 text-xs font-mono text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Delete
              </button>
            </div>
          )}
        </div>

        {loadError && <div className="mb-4"><ToastBanner type="error" message={loadError} onDismiss={() => setLoadError(null)} /></div>}
        {statusMessage && <div className="mb-4"><ToastBanner type="success" message={statusMessage} onDismiss={() => setStatusMessage(null)} /></div>}

        <RoboticsProjectViewer project={activeProject} />

        {editorOpen && canEdit && (
          <RoboticsEditorModal
            initialProject={editingProject}
            existingSlugs={projects.map((p) => p.slug)}
            onClose={() => {
              setEditorOpen(false);
              setEditingProject(null);
            }}
            onSaved={(savedSlug, savedStatus) => {
              setEditorOpen(false);
              setEditingProject(null);
              setStatusMessage(savedStatus === 'published' ? 'Project published.' : 'Draft saved.');
              if (savedSlug !== roboticsSlug) navigate(`/robotics/${savedSlug}`);
            }}
          />
        )}

        <ConfirmDialog
          open={Boolean(projectToDelete)}
          title="Delete project?"
          message={`Permanently delete "${projectToDelete?.title || ''}"? This cannot be undone.`}
          confirmLabel="Delete"
          isDestructive
          isBusy={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setProjectToDelete(null)}
        />
      </div>
    );
  }

  // Index View (/robotics)
  return (
    <div className="site-container pt-12 sm:pt-20 pb-14 sm:pb-16" aria-label="IoT and Robotics Page">
      <div className="mb-6">
        <div className="flex items-center justify-between gap-3 mb-6">
          {onBackToHome ? (
            <ScrollReveal variant="fade-up" duration={500}>
              <button
                type="button"
                onClick={onBackToHome}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer select-none focus:outline-none focus-visible:underline"
              >
                <span>←</span>
                <span>Back to Home</span>
              </button>
            </ScrollReveal>
          ) : (
            <span />
          )}

          {/* Admin-only + Add Project button in upper-right area */}
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditingProject(null);
                setEditorOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-mono font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Project</span>
            </button>
          )}
        </div>

        <ScrollReveal variant="mask-up" delay={40} duration={650}>
          <span className="inline-block text-xs uppercase tracking-widest font-mono text-[var(--text-muted)] select-none mb-2">
            Hardware & Embedded Systems
          </span>
        </ScrollReveal>

        <ScrollReveal variant="mask-up" delay={80} duration={700}>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.15]">
            IoT & Robotics
          </h1>
        </ScrollReveal>
      </div>

      {loadError && <div className="mb-5"><ToastBanner type="error" message={loadError} onDismiss={() => setLoadError(null)} /></div>}
      {statusMessage && <div className="mb-5"><ToastBanner type="success" message={statusMessage} onDismiss={() => setStatusMessage(null)} /></div>}

      {/* Search & Filters (shown only when projects exist) */}
      {visibleProjects.length > 0 && (
        <div className="space-y-3 mb-8">
          <div className="relative max-w-md">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects, components, or protocols..."
              aria-label="Search robotics projects"
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {statuses.length > 2 &&
              statuses.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSelectedStatus(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                    selectedStatus === st
                      ? 'bg-[var(--text-primary)] text-[var(--bg-page)] font-medium'
                      : 'border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            {categories.length > 2 &&
              categories.map((cat) => (
                <button
                  key={`cat-${cat}`}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                    selectedCategory === cat
                      ? 'border border-[var(--text-primary)] text-[var(--text-primary)] font-medium'
                      : 'border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat === 'All' ? 'All Categories' : cat}
                </button>
              ))}
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-xs font-mono text-[var(--text-muted)]">Loading projects…</p>
      ) : visibleProjects.length === 0 ? (
        <ScrollReveal variant="fade-up" delay={140} duration={650}>
          <p className="text-sm sm:text-[15px] text-[var(--text-body)] leading-relaxed font-normal max-w-2xl">
            No projects added yet.
          </p>
        </ScrollReveal>
      ) : filteredProjects.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">
          No projects match your search or filter.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProjects.map((project) => (
            <article
              key={project.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)] transition-colors overflow-hidden flex flex-col"
            >
              {project.thumbnail && (
                <button
                  type="button"
                  onClick={() => navigate(`/robotics/${project.slug}`)}
                  className="block w-full h-44 overflow-hidden border-0 p-0 bg-[var(--accent-tint)] cursor-pointer"
                >
                  <img
                    src={project.thumbnail}
                    alt={project.title}
                    loading="lazy"
                    className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                  />
                </button>
              )}

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                    <span>{project.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project.projectStatus}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project.difficulty}</span>
                    {canEdit && project.status === 'draft' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-600 dark:text-amber-400">Draft</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/robotics/${project.slug}`)}
                    className="text-left block w-full bg-transparent border-0 p-0 cursor-pointer"
                  >
                    <h2 className="text-base sm:text-lg font-semibold tracking-tight text-[var(--text-primary)] hover:underline underline-offset-4 m-0">
                      {project.title}
                    </h2>
                  </button>

                  {project.shortDescription && (
                    <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed line-clamp-3 m-0">
                      {project.shortDescription}
                    </p>
                  )}

                  <p className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums m-0">
                    {project.components.length} components · {project.connections.length} connections
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => navigate(`/robotics/${project.slug}`)}
                    className="text-xs font-mono text-[var(--text-primary)] hover:underline cursor-pointer"
                  >
                    Inspect Architecture →
                  </button>

                  {canEdit && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(project)}
                        aria-label={project.status === 'published' ? `Unpublish ${project.title}` : `Publish ${project.title}`}
                        title={project.status === 'published' ? 'Move to Drafts' : 'Publish'}
                        className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {project.status === 'published' ? (
                          <EyeOff className="w-3 h-3" />
                        ) : (
                          <Send className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProject(project);
                          setEditorOpen(true);
                        }}
                        aria-label={`Edit ${project.title}`}
                        className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setProjectToDelete(project)}
                        aria-label={`Delete ${project.title}`}
                        className="p-1.5 rounded-lg border border-red-500/20 text-red-500/80 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editorOpen && canEdit && (
        <RoboticsEditorModal
          initialProject={editingProject}
          existingSlugs={projects.map((p) => p.slug)}
          onClose={() => {
            setEditorOpen(false);
            setEditingProject(null);
          }}
          onSaved={(_slug, savedStatus) => {
            setEditorOpen(false);
            setEditingProject(null);
            setStatusMessage(savedStatus === 'published' ? 'Project published.' : 'Draft saved.');
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(projectToDelete)}
        title="Delete project?"
        message={`Permanently delete "${projectToDelete?.title || ''}"? This cannot be undone.`}
        confirmLabel="Delete"
        isDestructive
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setProjectToDelete(null)}
      />
    </div>
  );
};
