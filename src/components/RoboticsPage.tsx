import React from 'react';
import { ScrollReveal } from './ScrollReveal.tsx';

interface RoboticsPageProps {
  onBackToHome?: () => void;
  onSelectProject?: (slug: string) => void;
}

export const RoboticsPage: React.FC<RoboticsPageProps> = ({ onBackToHome }) => {
  return (
    <div 
      className="site-container pt-12 sm:pt-20 pb-14 sm:pb-16"
      aria-label="IoT and Robotics Page"
    >
        {/* Back navigation */}
        {onBackToHome && (
          <ScrollReveal variant="fade-up" duration={500}>
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150 mb-6 cursor-pointer select-none focus:outline-none focus-visible:underline"
            >
              <span>←</span>
              <span>Back to Home</span>
            </button>
          </ScrollReveal>
        )}

        {/* Category kicker */}
        <ScrollReveal variant="mask-up" delay={40} duration={650}>
          <span className="inline-block text-xs uppercase tracking-widest font-mono text-[var(--text-muted)] select-none mb-2">
            Hardware & Embedded Systems
          </span>
        </ScrollReveal>

        {/* Primary Page Title */}
        <ScrollReveal variant="mask-up" delay={80} duration={700}>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.15] mb-6">
            IoT & Robotics
          </h1>
        </ScrollReveal>

        {/* Simple empty-state message */}
        <ScrollReveal variant="fade-up" delay={140} duration={650}>
          <p className="text-sm sm:text-[15px] text-[var(--text-body)] leading-relaxed font-normal max-w-2xl">
            No projects added yet.
          </p>
        </ScrollReveal>
    </div>
  );
};
