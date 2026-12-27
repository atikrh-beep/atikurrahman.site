import React, { useState } from 'react';
import { ExternalLink, Cpu, GitBranch } from 'lucide-react';
import { RoboticsProjectRecord, SIGNAL_COLORS } from '../../types/cms.ts';
import { sanitizeUrl } from '../../utils/urlSafety.ts';
import { EngineeringDiagram } from './EngineeringDiagram.tsx';
import { MarkdownRenderer } from '../cms/MarkdownRenderer.tsx';
import { CodeBlockView } from '../cms/CodeBlockView.tsx';
import { ImageLightbox } from '../ImageLightbox.tsx';

interface RoboticsProjectViewerProps {
  project: RoboticsProjectRecord;
  compactMobile?: boolean;
}

export const RoboticsProjectViewer: React.FC<RoboticsProjectViewerProps> = ({
  project,
  compactMobile = false,
}) => {
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption?: string; alt?: string } | null>(null);

  const compMap = new Map(project.components.map((c) => [c.id, c]));
  const githubHref = sanitizeUrl(project.githubUrl);
  const docsHref = sanitizeUrl(project.documentationUrl);
  const demoHref = sanitizeUrl(project.demoUrl);

  const visibleDocSections = project.docSections.filter((s) => s.blocks && s.blocks.length > 0);

  return (
    <div className={`space-y-10 ${compactMobile ? 'text-sm' : ''}`}>
      {/* Header Metadata */}
      <header className="space-y-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--text-muted)]">
          <span>{project.category}</span>
          <span aria-hidden="true">·</span>
          <span>{project.projectStatus}</span>
          <span aria-hidden="true">·</span>
          <span>{project.difficulty}</span>
          {project.period && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{project.period}</span>
            </>
          )}
        </div>

        <h1 className={`${compactMobile ? 'text-2xl' : 'text-3xl sm:text-4xl'} font-semibold tracking-tight text-[var(--text-primary)] leading-tight m-0`}>
          {project.title || 'Untitled Project'}
        </h1>

        {project.shortDescription && (
          <p className="text-sm sm:text-base text-[var(--text-body)] leading-relaxed max-w-3xl m-0">
            {project.shortDescription}
          </p>
        )}

        {(githubHref || docsHref || demoHref) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {githubHref && (
              <a
                href={githubHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)]"
              >
                GitHub <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {docsHref && (
              <a
                href={docsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)]"
              >
                Documentation <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {demoHref && (
              <a
                href={demoHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)]"
              >
                Live Demo <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}
      </header>

      {/* Cover Thumbnail */}
      {project.thumbnail && (
        <figure className="m-0">
          <img
            src={project.thumbnail}
            alt={project.title}
            loading="lazy"
            onClick={() => setLightboxImage({ url: project.thumbnail!, alt: project.title })}
            className="w-full max-h-[440px] object-cover rounded-2xl border border-[var(--border-subtle)] cursor-pointer"
          />
        </figure>
      )}

      {/* Detailed Description */}
      {project.fullDescription && (
        <section className="space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] m-0">
            Description
          </h2>
          <MarkdownRenderer content={project.fullDescription} />
        </section>
      )}

      {/* Interactive Engineering Architecture Diagram */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
          <GitBranch className="w-4 h-4 text-[var(--text-muted)]" />
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] m-0">
            Interactive Hardware Architecture
          </h2>
        </div>

        <EngineeringDiagram
          components={project.components}
          connections={project.connections}
          settings={project.diagramSettings}
        />
      </section>

      {/* Component Specifications Grid */}
      {project.components.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
            <Cpu className="w-4 h-4 text-[var(--text-muted)]" />
            <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] m-0">
              Hardware Components ({project.components.length})
            </h2>
          </div>

          <div className={`grid grid-cols-1 ${compactMobile ? '' : 'sm:grid-cols-2'} gap-4`}>
            {project.components.map((comp) => (
              <div
                key={comp.id}
                className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5"
              >
                <div className="flex items-start gap-3">
                  {comp.photoUrl && (
                    <img
                      src={comp.photoUrl}
                      alt={comp.name}
                      loading="lazy"
                      onClick={() => setLightboxImage({ url: comp.photoUrl!, alt: comp.name })}
                      className="w-14 h-14 object-cover rounded-lg border border-[var(--border-subtle)] cursor-pointer shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] m-0">
                      {comp.category}
                      {comp.manufacturerModel ? ` · ${comp.manufacturerModel}` : ''}
                    </p>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                      {comp.name}
                    </h3>
                  </div>
                </div>

                {comp.description && (
                  <p className="text-xs text-[var(--text-body)] leading-relaxed m-0">
                    {comp.description}
                  </p>
                )}

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono text-[var(--text-muted)]">
                  {comp.voltage && <span>V: {comp.voltage}</span>}
                  {comp.current && <span>I: {comp.current}</span>}
                  {comp.protocol && <span>Protocol: {comp.protocol}</span>}
                </div>

                {comp.pins.length > 0 && (
                  <p className="text-[11px] font-mono text-[var(--text-muted)] m-0">
                    Pins: {comp.pins.join(', ')}
                  </p>
                )}

                {comp.specs && comp.specs.length > 0 && (
                  <dl className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[var(--border-subtle)] m-0">
                    {comp.specs.map((spec, sIdx) => (
                      <div key={sIdx} className="text-[11px] font-mono">
                        <dt className="text-[var(--text-muted)]">{spec.label}</dt>
                        <dd className="text-[var(--text-primary)] m-0">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                {sanitizeUrl(comp.datasheetUrl) && (
                  <a
                    href={sanitizeUrl(comp.datasheetUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--text-primary)] underline underline-offset-4"
                  >
                    Datasheet <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Circuit Connections Table */}
      {project.connections.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-2 m-0">
            Pin &amp; Circuit Connections ({project.connections.length})
          </h2>

          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--accent-tint)] text-[var(--text-muted)]">
                  <th className="px-3 py-2.5 font-medium whitespace-nowrap">Source</th>
                  <th className="px-3 py-2.5 font-medium whitespace-nowrap">Destination</th>
                  <th className="px-3 py-2.5 font-medium whitespace-nowrap">Signal</th>
                  <th className="px-3 py-2.5 font-medium whitespace-nowrap">Voltage</th>
                  <th className="px-3 py-2.5 font-medium">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {project.connections.map((conn) => (
                  <tr key={conn.id}>
                    <td className="px-3 py-2.5 text-[var(--text-primary)] whitespace-nowrap">
                      {compMap.get(conn.sourceComponentId)?.name || 'Unknown'} · {conn.sourcePin}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-primary)] whitespace-nowrap">
                      {compMap.get(conn.destinationComponentId)?.name || 'Unknown'} · {conn.destinationPin}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-body)]">
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: conn.wireColor || SIGNAL_COLORS[conn.signalType] }}
                        />
                        {conn.signalType}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-muted)] whitespace-nowrap">
                      {conn.voltageLevel || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-body)] font-sans">
                      {conn.purpose}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Ordered Engineering Documentation Sections */}
      {visibleDocSections.length > 0 && (
        <div className="space-y-8">
          {visibleDocSections.map((section, idx) => (
            <section key={section.id} className="space-y-4">
              <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-2 m-0">
                {String(idx + 1).padStart(2, '0')}. {section.title}
              </h2>
              <div className="space-y-5">
                {section.blocks.map((block) => {
                  if (block.type === 'text') {
                    return <MarkdownRenderer key={block.id} content={block.content} />;
                  }
                  if (block.type === 'image' && block.url) {
                    return (
                      <figure key={block.id} className="space-y-2 m-0">
                        <img
                          src={block.url}
                          alt={block.alt || block.caption || section.title}
                          loading="lazy"
                          onClick={() =>
                            setLightboxImage({ url: block.url, caption: block.caption, alt: block.alt })
                          }
                          className="w-full max-h-[500px] object-contain rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] cursor-pointer"
                        />
                        {block.caption && (
                          <figcaption className="text-xs font-mono text-[var(--text-muted)] text-center">
                            {block.caption}
                          </figcaption>
                        )}
                      </figure>
                    );
                  }
                  if (block.type === 'code') {
                    return (
                      <CodeBlockView
                        key={block.id}
                        code={block.code}
                        language={block.language}
                        filename={block.filename}
                        description={block.description}
                      />
                    );
                  }
                  if (block.type === 'technical_specs') {
                    return (
                      <div key={block.id} className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2">
                        {block.title && (
                          <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)] m-0">
                            {block.title}
                          </h4>
                        )}
                        <dl className={`grid grid-cols-1 ${compactMobile ? '' : 'sm:grid-cols-2'} gap-2 m-0`}>
                          {block.items.map((item, itIdx) => (
                            <div key={itIdx} className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-tint)] text-xs font-mono">
                              <dt className="text-[var(--text-muted)]">{item.label}</dt>
                              <dd className="text-[var(--text-primary)] m-0">{item.value}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    );
                  }
                  return null;
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Gallery */}
      {project.gallery && project.gallery.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-2 m-0">
            Gallery
          </h2>
          <div className={`grid grid-cols-1 ${compactMobile ? '' : 'sm:grid-cols-2'} gap-4`}>
            {project.gallery.map((g, gi) => (
              <figure key={gi} className="space-y-1.5 m-0">
                <img
                  src={g.url}
                  alt={g.alt || g.caption || `Project photo ${gi + 1}`}
                  loading="lazy"
                  onClick={() => setLightboxImage({ url: g.url, caption: g.caption, alt: g.alt })}
                  className="w-full h-52 object-cover rounded-xl border border-[var(--border-subtle)] cursor-pointer"
                />
                {g.caption && (
                  <figcaption className="text-[11px] font-mono text-[var(--text-muted)]">
                    {g.caption}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}

      {lightboxImage && (
        <ImageLightbox
          url={lightboxImage.url}
          caption={lightboxImage.caption}
          alt={lightboxImage.alt}
          onClose={() => setLightboxImage(null)}
        />
      )}
    </div>
  );
};
