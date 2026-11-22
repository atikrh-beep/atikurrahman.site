import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, AppRoute } from '../context/RouterContext.tsx';
import {
  Clipboard,
  Code,
  Laptop,
  AtSign,
} from 'lucide-react';

// Geometric pentagon-shaped house outline without door or interior lines
const PentagonHouseIcon: React.FC<{ className?: string; strokeWidth?: number }> = ({
  className = 'w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]',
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

  // Exactly five icons in required order:
  // 1. Home (Pentagon-shaped house silhouette)
  // 2. Notes
  // 3. Code
  // 4. IoT & Robotics (Laptop)
  // 5. Contact (@)
  const navItems: NavItemConfig[] = [
    {
      id: 'home',
      tooltip: 'Home',
      routeMatch: 'home',
      icon: <PentagonHouseIcon className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
    {
      id: 'notes',
      tooltip: 'Notes',
      routeMatch: 'notes',
      icon: <Clipboard className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
    {
      id: 'code',
      tooltip: 'Code',
      routeMatch: 'code',
      icon: <Code className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
    {
      id: 'robotics',
      tooltip: 'IoT & Robotics',
      routeMatch: 'robotics',
      icon: <Laptop className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
    {
      id: 'contact',
      tooltip: 'Contact',
      icon: <AtSign className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.8} />,
    },
  ];

  // Active route target
  const activeTarget: NavTarget | null =
    activeRoute === 'home' || activeRoute === 'notes' || activeRoute === 'code' || activeRoute === 'robotics'
      ? activeRoute
      : null;

  // The indicator smoothly follows the hovered icon, returning to the active icon on mouse leave
  const currentTarget: NavTarget | null = hoveredItem || activeTarget;

  // Compute horizontal center position of the single circular indicator dot inside dock padding box
  const updateDotPosition = useCallback(() => {
    const dockEl = dockRef.current;
    if (!currentTarget || !dockEl) {
      setIsIndicatorVisible(false);
      return;
    }

    const targetIndex =
      currentTarget === 'home'
        ? 0
        : currentTarget === 'notes'
          ? 1
          : currentTarget === 'code'
            ? 2
            : currentTarget === 'robotics'
              ? 3
              : currentTarget === 'contact'
                ? 4
                : -1;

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

  const handleRouteClick = (item: NavItemConfig) => {
    switch (item.id) {
      case 'home':
        navigate('/');
        break;
      case 'notes':
        navigate('/notes');
        break;
      case 'code':
        navigate('/code');
        break;
      case 'robotics':
        navigate('/robotics');
        break;
    }
  };

  return (
    <nav
      role="navigation"
      aria-label="Floating Navigation Capsule"
      className="fixed bottom-5 sm:bottom-6 left-1/2 z-50 select-none pointer-events-auto -translate-x-1/2"
    >
      <div 
        ref={dockRef}
        onMouseLeave={() => setHoveredItem(null)}
        className="relative flex items-center gap-2 sm:gap-3 px-3.5 py-1 sm:px-4 sm:py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 backdrop-blur-md shadow-lg shadow-black/20"
      >
        {navItems.map((item, index) => {
          const isActive = item.routeMatch && activeRoute === item.routeMatch;
          const isHovered = hoveredItem === item.id;
          const sharedItemClass = `relative w-[34px] h-8 sm:w-9 sm:h-[34px] rounded-full inline-flex items-center justify-center transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--text-primary)] ${
            isActive
              ? 'text-[var(--text-primary)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`;

          return (
            <div key={item.id} className="relative flex flex-col items-center">
              {/* Elegant plain text tooltip above hovered icon */}
              {isHovered && (
                <div
                  role="tooltip"
                  className="absolute -top-7 sm:-top-8 left-1/2 -translate-x-1/2 text-[11px] font-mono font-medium tracking-tight text-[var(--text-primary)] pointer-events-none whitespace-nowrap animate-fade-in drop-shadow-sm select-none"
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
                  onClick={() => handleRouteClick(item)}
                  onMouseEnter={() => setHoveredItem(item.id)}
                  onMouseMove={() => setHoveredItem(item.id)}
                  onFocus={() => setHoveredItem(item.id)}
                  onBlur={() => setHoveredItem(null)}
                  aria-label={item.tooltip}
                  className={sharedItemClass}
                >
                  {item.icon}
                </button>
              )}
            </div>
          );
        })}

        {/* 
          ANIMATED HOVER INDICATOR
          - A single small circular dot beneath the icons
          - Smoothly follows cursor as it moves between icons
          - Returns to the active route item when cursor leaves the capsule
          - Exactly ONE dot at all times
        */}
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
