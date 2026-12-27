import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, AppRoute } from '../context/RouterContext.tsx';
import {
  Clipboard,
  Code,
  Laptop,
  Award,
  FileText,
  AtSign,
} from 'lucide-react';

// Geometric pentagon-shaped house outline without door or interior lines
const PentagonHouseIcon: React.FC<{ className?: string; strokeWidth?: number }> = ({
  className = 'w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]',
  strokeWidth = 1.8,
}) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3.5 L20.5 10 V20.5 H3.5 V10 Z" />
  </svg>
);

export type NavTarget = AppRoute | 'contact';

interface NavItemConfig {
  id: NavTarget;
  tooltip: string;
  icon: React.ReactNode;
  routeMatch?: AppRoute;
  path?: string;
}

const CONTACT_EMAIL_HREF = 'mailto:www.atik9909@gmail.com?subject=Email';

export const BottomNavigation: React.FC = () => {
  const { activeRoute, navigate } = useRouter();
  const [hoveredItem, setHoveredItem] = useState<NavTarget | null>(null);

  const dockRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const [indicatorLeft, setIndicatorLeft] = useState<number | null>(null);
  const [isIndicatorVisible, setIsIndicatorVisible] = useState<boolean>(false);
  const [hasInitializedIndicator, setHasInitializedIndicator] = useState<boolean>(false);

  // Exact required 7-item order:
  // 1. Home
  // 2. Notes
  // 3. Code
  // 4. IoT & Robotics
  // 5. Achievements & Certificates
  // 6. Resume
  // 7. Contact
  const navItems: NavItemConfig[] = [
    {
      id: 'home',
      tooltip: 'Home',
      routeMatch: 'home',
      path: '/',
      icon: <PentagonHouseIcon className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
    {
      id: 'notes',
      tooltip: 'Notes',
      routeMatch: 'notes',
      path: '/notes',
      icon: <Clipboard className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
    {
      id: 'code',
      tooltip: 'Code',
      routeMatch: 'code',
      path: '/code',
      icon: <Code className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
    {
      id: 'robotics',
      tooltip: 'IoT & Robotics',
      routeMatch: 'robotics',
      path: '/robotics',
      icon: <Laptop className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
    {
      id: 'achievements',
      tooltip: 'Achievements & Certificates',
      routeMatch: 'achievements',
      path: '/achievements',
      icon: <Award className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
    {
      id: 'resume',
      tooltip: 'Resume',
      routeMatch: 'resume',
      path: '/resume',
      icon: <FileText className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
    {
      id: 'contact',
      tooltip: 'Contact',
      icon: <AtSign className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
  ];

  const activeTarget: NavTarget | null = navItems.some((item) => item.routeMatch === activeRoute)
    ? activeRoute
    : null;

  const currentTarget: NavTarget | null = hoveredItem || activeTarget;

  const updateDotPosition = useCallback(() => {
    const dockEl = dockRef.current;
    if (!currentTarget || !dockEl) {
      setIsIndicatorVisible(false);
      return;
    }

    const targetIndex = navItems.findIndex((item) => item.id === currentTarget);
    if (targetIndex !== -1) {
      const buttonEl = itemRefs.current[targetIndex];
      if (buttonEl) {
        const dockRect = dockEl.getBoundingClientRect();
        const btnRect = buttonEl.getBoundingClientRect();
        const center = btnRect.left - (dockRect.left + dockEl.clientLeft) + btnRect.width / 2;
        setIndicatorLeft(center);
        setIsIndicatorVisible(true);
        if (!hasInitializedIndicator) {
          requestAnimationFrame(() => setHasInitializedIndicator(true));
        }
        return;
      }
    }

    setIsIndicatorVisible(false);
  }, [currentTarget, hasInitializedIndicator]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(updateDotPosition);
    return () => window.cancelAnimationFrame(rafId);
  }, [updateDotPosition]);

  useEffect(() => {
    const handleResize = () => updateDotPosition();
    window.addEventListener('resize', handleResize, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && dockRef.current) {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(dockRef.current);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
    };
  }, [updateDotPosition]);

  return (
    <nav
      role="navigation"
      aria-label="Floating Navigation Capsule"
      className="fixed bottom-4 sm:bottom-6 left-1/2 z-50 select-none pointer-events-auto -translate-x-1/2 max-w-[calc(100vw-1rem)]"
    >
      <div
        ref={dockRef}
        onMouseLeave={() => setHoveredItem(null)}
        className="relative flex items-center gap-1 min-[375px]:gap-1.5 sm:gap-2.5 px-2.5 min-[375px]:px-3 sm:px-4 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 backdrop-blur-md shadow-lg shadow-black/20"
      >
        {navItems.map((item, index) => {
          const isActive = item.routeMatch && activeRoute === item.routeMatch;
          const isHovered = hoveredItem === item.id;
          const sharedItemClass = `relative w-8 h-8 sm:w-9 sm:h-[34px] rounded-full inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--text-primary)] ${
            isActive
              ? 'text-[var(--text-primary)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`;

          return (
            <div key={item.id} className="relative flex flex-col items-center">
              {isHovered && (
                <div
                  role="tooltip"
                  className="absolute -top-7 sm:-top-8 left-1/2 -translate-x-1/2 px-1.5 py-0.5 text-[11px] font-mono font-medium tracking-tight text-[var(--text-primary)] bg-[var(--bg-surface)]/90 rounded border border-[var(--border-subtle)] pointer-events-none whitespace-nowrap animate-fade-in shadow-sm select-none"
                >
                  {item.tooltip}
                </div>
              )}

              {item.id === 'contact' ? (
                <a
                  ref={(el) => {
                    itemRefs.current[index] = el;
                  }}
                  href={CONTACT_EMAIL_HREF}
                  onMouseEnter={() => setHoveredItem(item.id)}
                  onMouseMove={() => setHoveredItem(item.id)}
                  onFocus={() => setHoveredItem(item.id)}
                  onBlur={() => setHoveredItem(null)}
                  aria-label="Send email to www.atik9909@gmail.com"
                  className={sharedItemClass}
                >
                  {item.icon}
                </a>
              ) : (
                <button
                  ref={(el) => {
                    itemRefs.current[index] = el;
                  }}
                  type="button"
                  onClick={() => item.path && navigate(item.path)}
                  onMouseEnter={() => setHoveredItem(item.id)}
                  onMouseMove={() => setHoveredItem(item.id)}
                  onFocus={() => setHoveredItem(item.id)}
                  onBlur={() => setHoveredItem(null)}
                  aria-label={item.tooltip}
                  aria-current={isActive ? 'page' : undefined}
                  className={sharedItemClass}
                >
                  {item.icon}
                </button>
              )}
            </div>
          );
        })}

        {indicatorLeft !== null && (
          <span
            aria-hidden="true"
            className="absolute bottom-1 left-0 w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-[var(--text-primary)] pointer-events-none motion-reduce:transition-none"
            style={{
              transform: `translate3d(calc(${indicatorLeft}px - 50%), 0, 0)`,
              opacity: isIndicatorVisible ? 1 : 0,
              willChange: 'transform, opacity',
              transition: hasInitializedIndicator
                ? 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'opacity 180ms ease',
            }}
          />
        )}
      </div>
    </nav>
  );
};
