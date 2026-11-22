import React from 'react';
import { 
  PROGRAMMING_DESCRIPTION, 
  PROGRAMMING_STATS, 
  PROGRAMMING_PROFILES 
} from '../data/portfolioData.ts';
import { VJudgeIcon, TophIcon, BeecrowdIcon } from './Icons.tsx';
import { ScrollReveal } from './ScrollReveal.tsx';
import { useRouter } from '../context/RouterContext.tsx';

interface ProgrammingPageProps {
  onBackToHome?: () => void;
}

export const ProgrammingPage: React.FC<ProgrammingPageProps> = ({ onBackToHome }) => {
  const { navigate } = useRouter();
  const getPlatformIcon = (iconKey: string) => {
    switch (iconKey) {
      case 'vjudge':
        return <VJudgeIcon className="w-4 h-4" />;
      case 'toph':
        return <TophIcon className="w-4 h-4" />;
      case 'beecrowd':
        return <BeecrowdIcon className="w-4 h-4" />;
      default:
        return null;
    }
  };

  return (
    <div 
      className="site-container pt-12 sm:pt-20 pb-14 sm:pb-16"
      aria-label="Programming Page"
    >
      {/* Editorial Page Heading */}
      <div className="mb-10 sm:mb-12">
        <ScrollReveal variant="fade-up" duration={500}>
          <button
            type="button"
            onClick={() => (onBackToHome ? onBackToHome() : navigate('/'))}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150 mb-6 cursor-pointer select-none focus:outline-none focus-visible:underline"
          >
            <span aria-hidden="true">←</span>
            <span>Back to Home</span>
          </button>
        </ScrollReveal>

        <ScrollReveal variant="mask-up" delay={80} duration={700}>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.15] mb-3">
            Programming
          </h1>
        </ScrollReveal>

        {/* Short & elegant description */}
        <ScrollReveal variant="fade-up" delay={140} duration={650}>
          <p className="text-sm sm:text-[15px] text-[var(--text-body)] font-normal leading-relaxed max-w-2xl">
            {PROGRAMMING_DESCRIPTION}
          </p>
        </ScrollReveal>
      </div>

      {/* 
        PROGRAMMING STATISTICS BAR:
        - Compact horizontal editorial metrics bar preserving exact values & labels
      */}
      <ScrollReveal variant="fade-up" delay={180} duration={700} className="mb-12 sm:mb-14">
        <dl className="grid grid-cols-1 sm:grid-cols-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] select-none m-0">
          {PROGRAMMING_STATS.map((stat) => (
            <div
              key={stat.id}
              className="px-5 py-4 sm:px-6 sm:py-5 flex sm:flex-col items-baseline sm:items-start justify-between sm:justify-center gap-2 transition-colors duration-200 hover:bg-[var(--accent-tint)] cursor-default"
            >
              <dt className="text-[11px] uppercase tracking-wider font-mono text-[var(--text-muted)] order-2 sm:order-1">
                {stat.label}
              </dt>
              <dd className="m-0 text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)] font-mono tabular-nums leading-none order-1 sm:order-2">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </ScrollReveal>

      {/* 
        SUBSECTION: PROFILES
        - Cleanly lists VJudge, Toph, and Beecrowd
        - Minimal icons, handles, and "View Profile →" actions
      */}
      <div className="space-y-5">
        <ScrollReveal variant="mask-up" delay={200} duration={650} className="pb-2.5 border-b border-[var(--border-subtle)]">
          <h2 className="text-[11px] uppercase tracking-widest font-mono text-[var(--text-muted)] select-none">
            Profiles
          </h2>
        </ScrollReveal>

        <div className="divide-y divide-[var(--border-subtle)]">
          {PROGRAMMING_PROFILES.map((profile, idx) => (
            <ScrollReveal
              key={profile.id}
              variant="fade-up"
              delay={240 + idx * 70}
              duration={650}
            >
              <div
                className="py-3.5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 group transition-colors duration-150"
              >
                <div className="flex items-center gap-3">
                  <span className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0 transition-transform duration-200 group-hover:scale-105">
                    {getPlatformIcon(profile.iconKey)}
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)] font-mono">
                      {profile.name}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      @{profile.handle}
                    </span>
                  </div>
                </div>

                {/* Minimal "View Profile →" link */}
                <a
                  href={profile.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-primary)] hover:underline focus:outline-none self-start sm:self-auto cursor-pointer"
                  title={`Open ${profile.name} Profile`}
                >
                  <span>View Profile</span>
                  <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                </a>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </div>
  );
};

