import React from 'react';
import { TECH_ROW_TOP, TECH_ROW_BOTTOM } from '../data/portfolioData.ts';
import { TechItem } from '../types.ts';
import { TechIcon } from './Icons.tsx';
import { ScrollReveal } from './ScrollReveal.tsx';

interface MarqueeRowConfig {
  id: string;
  items: TechItem[];
  direction: 'reverse' | 'forward';
}

const TechPill: React.FC<{ item: TechItem; isDuplicate?: boolean }> = ({
  item,
  isDuplicate = false,
}) => {
  return (
    <div
      aria-hidden={isDuplicate || undefined}
      className={`inline-flex items-center gap-2 mx-1 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors duration-200 select-none shrink-0 cursor-default ${
        isDuplicate ? 'ticker-duplicate' : ''
      }`}
    >
      <span className="shrink-0 flex items-center justify-center">
        <TechIcon iconKey={item.iconKey} className="w-3.5 h-3.5" />
      </span>
      <span className="flex flex-col leading-[1.2] text-left">
        <span className="text-[10.5px] font-mono font-medium tracking-tight whitespace-nowrap text-[var(--text-primary)]">
          {item.name}
        </span>
        {item.description && (
          <span className="text-[9.5px] font-normal whitespace-nowrap text-[var(--text-muted)]">
            {item.description}
          </span>
        )}
      </span>
    </div>
  );
};

export const TechnologyStack: React.FC = () => {
  const rows: MarqueeRowConfig[] = [
    {
      id: 'top',
      items: TECH_ROW_TOP,
      direction: 'reverse', // Left -> Right
    },
    {
      id: 'bottom',
      items: TECH_ROW_BOTTOM,
      direction: 'forward', // Right -> Left
    },
  ];

  return (
    <section
      id="stack"
      className="w-full pt-4 sm:pt-6 pb-8 sm:pb-12 overflow-x-hidden"
      aria-label="Technologies, Platforms & Ecosystem"
    >
      <div className="site-container space-y-4 mb-5">
        <div>
          <ScrollReveal variant="mask-up" duration={650}>
            <span className="inline-block text-[11px] uppercase tracking-wider font-mono text-[var(--text-muted)] select-none">
              Technology &amp; Stack
            </span>
          </ScrollReveal>
        </div>

        <div className="space-y-1">
          <ScrollReveal variant="mask-up" delay={60} duration={700}>
            <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              Technologies, Platforms &amp; Ecosystem
            </h2>
          </ScrollReveal>
          <ScrollReveal variant="fade-up" delay={120} duration={650}>
            <p className="text-[11px] sm:text-xs text-[var(--text-muted)] font-normal leading-relaxed">
              Cloud infrastructure, foundational languages, and development environments.
            </p>
          </ScrollReveal>
        </div>
      </div>

      {/* Full-viewport continuous two-row infinite marquee */}
      <ScrollReveal
        variant="fade"
        delay={150}
        duration={800}
        className="w-full overflow-hidden py-1.5 space-y-2 touch-pan-y"
      >
        {rows.map((row) => {
          // 3x items per half ensures seamless edge-to-edge coverage across all viewports
          const oneHalf = [...row.items, ...row.items, ...row.items];
          const sequence = [...oneHalf, ...oneHalf];
          const animationClass =
            row.direction === 'reverse' ? 'animate-ticker-reverse' : 'animate-ticker-forward';

          return (
            <div key={row.id} className="w-full overflow-hidden touch-pan-y">
              <div className={`ticker-track flex w-max ${animationClass} touch-pan-y`}>
                {sequence.map((item, idx) => (
                  <TechPill
                    key={`${row.id}-${item.name}-${idx}`}
                    item={item}
                    isDuplicate={idx >= row.items.length}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </ScrollReveal>
    </section>
  );
};
