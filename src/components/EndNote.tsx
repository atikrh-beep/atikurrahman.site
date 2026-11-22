import React, { useEffect, useState } from 'react';
import { CLOSING_NOTE } from '../data/portfolioData.ts';
import { useReveal } from '../context/RevealContext.tsx';
import { useReachedBottom } from '../hooks/useReachedBottom.ts';

export const EndNote: React.FC = () => {
  const { isSiteLoaded } = useReveal();
  const reachedBottom = useReachedBottom();

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  const isVisible = isSiteLoaded && (prefersReducedMotion || reachedBottom);

  return (
    <section
      aria-label="Closing note"
      className={`end-note ${isVisible ? 'on' : ''}`}
    >
      {CLOSING_NOTE.lines.map((line, index) => (
        <p key={index} className="end-note-line">
          {line}
        </p>
      ))}
      <p className="end-note-signoff">{CLOSING_NOTE.signoff}</p>
    </section>
  );
};
