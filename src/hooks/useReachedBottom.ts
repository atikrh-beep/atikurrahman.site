import { useEffect, useRef, useState } from 'react';

const ENTER_THRESHOLD_PX = 40;
const EXIT_THRESHOLD_PX = 120;

export function useReachedBottom(): boolean {
  const [reachedBottom, setReachedBottom] = useState<boolean>(false);
  const reachedRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    let rafId: number | null = null;

    const evaluate = () => {
      rafId = null;
      const viewportHeight = window.innerHeight;
      const scrollHeight = document.documentElement.scrollHeight;

      if (scrollHeight <= viewportHeight) {
        if (!reachedRef.current) {
          reachedRef.current = true;
          setReachedBottom(true);
        }
        return;
      }

      const currentBottom = viewportHeight + window.scrollY;

      if (!reachedRef.current) {
        if (currentBottom >= scrollHeight - ENTER_THRESHOLD_PX) {
          reachedRef.current = true;
          setReachedBottom(true);
        }
      } else {
        if (currentBottom < scrollHeight - EXIT_THRESHOLD_PX) {
          reachedRef.current = false;
          setReachedBottom(false);
        }
      }
    };

    const scheduleEvaluate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(evaluate);
    };

    evaluate();

    window.addEventListener('scroll', scheduleEvaluate, { passive: true });
    window.addEventListener('resize', scheduleEvaluate, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      resizeObserver = new ResizeObserver(scheduleEvaluate);
      resizeObserver.observe(document.body);
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', scheduleEvaluate);
      window.removeEventListener('resize', scheduleEvaluate);
      resizeObserver?.disconnect();
    };
  }, []);

  return reachedBottom;
}
