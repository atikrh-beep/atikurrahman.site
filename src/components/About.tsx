import React from 'react';
import { SectionContainer } from './SectionContainer.tsx';
import { ScrollReveal } from './ScrollReveal.tsx';
import { GlassAccordionSocial } from './GlassAccordionSocial.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import { UNIVERSITY_NAME, UNIVERSITY_DEPARTMENT } from '../data/portfolioData.ts';

const editorialLinkClass =
  'text-[var(--text-primary)] underline decoration-[var(--border-hover)] underline-offset-[5px] hover:decoration-[var(--text-primary)] transition-colors duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--text-primary)] rounded-sm';

export const About: React.FC = () => {
  const { navigate } = useRouter();

  const handleRouteClick = (path: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(path);
  };

  return (
    <SectionContainer id="about" label="About" className="!pb-5 sm:!pb-7">
      <div className="space-y-6">
        {/* Refined Editorial Introduction */}
        <ScrollReveal variant="fade-up" delay={40} duration={700}>
          <div className="w-full space-y-4 text-[15px] sm:text-base text-[var(--text-body)] leading-[1.8] font-normal tracking-[-0.005em] text-pretty">
            <p className="m-0">
              I&apos;m a{' '}
              <span className="text-[var(--text-primary)] font-medium">
                {UNIVERSITY_DEPARTMENT}
              </span>{' '}
              student at {UNIVERSITY_NAME} who enjoys exploring technology, solving programming
              problems, and turning ideas into{' '}
              <a
                href="https://github.com/atikrh-beep"
                target="_blank"
                rel="noopener noreferrer"
                className={editorialLinkClass}
              >
                practical projects
              </a>
              .
            </p>
            <p className="m-0 text-[var(--text-body)]/90">
              My interests continue to grow across algorithms, AI, software craftsmanship, and{' '}
              <a
                href="/robotics"
                onClick={handleRouteClick('/robotics')}
                className={editorialLinkClass}
              >
                emerging technologies
              </a>
              .
            </p>
          </div>
        </ScrollReveal>

        {/* White Glass Accordion Social Navigation — Left-aligned with About text */}
        <div className="pt-2 flex justify-start">
          <ScrollReveal variant="fade-up" delay={80} duration={650}>
            <GlassAccordionSocial />
          </ScrollReveal>
        </div>
      </div>
    </SectionContainer>
  );
};
