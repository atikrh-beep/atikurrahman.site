import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type AppRoute = 'home' | 'notes' | 'code' | 'robotics' | 'achievements' | 'resume' | 'admin';

interface RouterContextType {
  pathname: string;
  activeRoute: AppRoute;
  noteSlug: string | null;
  roboticsSlug: string | null;
  navigate: (path: string) => void;
}

const RouterContext = createContext<RouterContextType>({
  pathname: '/',
  activeRoute: 'home',
  noteSlug: null,
  roboticsSlug: null,
  navigate: () => {},
});

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pathname, setPathname] = useState<string>(() => {
    if (typeof window === 'undefined') return '/';
    return window.location.pathname || '/';
  });

  // Listen to browser forward/back buttons (popstate)
  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname || '/');
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (typeof window === 'undefined') return;

    if (to !== window.location.pathname) {
      window.history.pushState({}, '', to);
      setPathname(to);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Preserve exact slug casing from original pathname (case-insensitive prefix matching)
  const lower = pathname.toLowerCase();
  let activeRoute: AppRoute = 'home';
  let noteSlug: string | null = null;
  let roboticsSlug: string | null = null;

  if (lower.startsWith('/admin')) {
    activeRoute = 'admin';
  } else if (lower.startsWith('/notes')) {
    activeRoute = 'notes';
    const match = pathname.match(/^\/notes\/([^/?#]+)/i);
    if (match) {
      noteSlug = decodeURIComponent(match[1]);
    }
  } else if (lower.startsWith('/code') || lower.startsWith('/programming')) {
    activeRoute = 'code';
  } else if (lower.startsWith('/robotics')) {
    activeRoute = 'robotics';
    const match = pathname.match(/^\/robotics\/([^/?#]+)/i);
    if (match) {
      roboticsSlug = decodeURIComponent(match[1]);
    }
  } else if (lower.startsWith('/achievements')) {
    activeRoute = 'achievements';
  } else if (lower.startsWith('/resume')) {
    activeRoute = 'resume';
  } else {
    activeRoute = 'home';
  }

  return (
    <RouterContext.Provider value={{ pathname, activeRoute, noteSlug, roboticsSlug, navigate }}>
      {children}
    </RouterContext.Provider>
  );
};

export const useRouter = () => useContext(RouterContext);
