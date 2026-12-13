import { useSyncExternalStore } from 'react';

/** Minimal History-API router: '/' (public site), '/story/:slug' (article reader), '/about' · '/contact' · '/privacy-policy' (trust pages) and '/admin' (CMS). */

const NAV_EVENT = 'ipulse:navigate';

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAV_EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAV_EVENT, onChange);
  };
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname, () => '/');
}

export interface NavigateOptions {
  /** Replace the current history entry instead of pushing a new one. */
  replace?: boolean;
  /** Scroll the window to the top after navigating (default true). */
  scroll?: boolean;
  /** history.state for the new entry. */
  state?: Record<string, unknown>;
}

export function navigate(to: string, opts: NavigateOptions = {}): void {
  const { replace = false, scroll = true, state = {} } = opts;
  if (window.location.pathname === to) return;
  if (replace) window.history.replaceState(state, '', to);
  else window.history.pushState(state, '', to);
  window.dispatchEvent(new Event(NAV_EVENT));
  if (scroll) window.scrollTo({ top: 0 });
}

export const isAdminPath = (pathname: string) => pathname === '/admin' || pathname.startsWith('/admin/');

const STORY_RE = /^\/story\/([^/]+)\/?$/;

export const storyPath = (slug: string) => `/story/${encodeURIComponent(slug)}`;

/** The slug in a '/story/:slug' path, or null for any other path. */
export function matchStoryPath(pathname: string): string | null {
  const m = STORY_RE.exec(pathname);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return m[1];
  }
}

/** How many story entries this session pushed on top of the page the reader was opened from. */
export function getStoryDepth(): number {
  const depth = (window.history.state as { storyDepth?: unknown } | null)?.storyDepth;
  return typeof depth === 'number' && depth > 0 ? depth : 0;
}

/** Crawlable trust & legal pages (required for AdSense review). Served by the SPA on direct load via vercel.json. */
export const STATIC_PAGES = {
  '/about': 'about',
  '/contact': 'contact',
  '/privacy-policy': 'privacy',
} as const;

export type StaticPageId = (typeof STATIC_PAGES)[keyof typeof STATIC_PAGES];

/** The static page for a pathname ('/about', '/about/' …), or null. */
export function matchStaticPage(pathname: string): StaticPageId | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return (STATIC_PAGES as Record<string, StaticPageId>)[clean.toLowerCase()] ?? null;
}

/** Click handler for a real <a href> link: in-app navigation for plain left clicks, native behaviour otherwise. */
export function onLinkClick(to: string) {
  return (e: { preventDefault: () => void; button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
}
