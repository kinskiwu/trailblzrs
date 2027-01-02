import { useCallback, useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

const APP_NAME = 'Trailblzrs';

const focusHasFallen = () =>
  document.activeElement === null || document.activeElement === document.body;

const wasReplaced = (heading: HTMLElement | null) =>
  heading !== null && !heading.isConnected && focusHasFallen();

export const focusHeadingIfFocusFell = () => {
  if (focusHasFallen()) {
    document.querySelector('h1')?.focus({ preventScroll: true });
  }
};

/** Titles the page and returns a ref for its main heading, focused on each new path. */
export const usePageHeading = (title: string) => {
  const { pathname } = useLocation();
  const focusedPathRef = useRef<string | null>(null);
  const focusedHeadingRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    document.title = title === APP_NAME ? APP_NAME : `${title} · ${APP_NAME}`;
  }, [title]);

  return useCallback(
    (heading: HTMLElement | null) => {
      if (!heading) return;
      const handled = focusedPathRef.current === pathname;
      if (handled && !wasReplaced(focusedHeadingRef.current)) return;
      focusedPathRef.current = pathname;
      focusedHeadingRef.current = heading;
      heading.focus({ preventScroll: true });
    },
    [pathname],
  );
};
