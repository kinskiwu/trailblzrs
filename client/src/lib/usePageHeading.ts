import { useCallback, useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

const APP_NAME = 'Trailblzrs';
const FIRST_ENTRY_KEY = 'default';

const focusHasFallen = () =>
  document.activeElement === null || document.activeElement === document.body;

const wasReplaced = (heading: HTMLElement | null) =>
  heading !== null && !heading.isConnected && focusHasFallen();

/** Titles the page and returns a ref for its main heading, focused after each navigation. */
export const usePageHeading = (title: string) => {
  const { pathname, key } = useLocation();
  const navigated = key !== FIRST_ENTRY_KEY;
  const focusedPathRef = useRef(navigated ? null : pathname);
  const focusedHeadingRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);

  return useCallback(
    (heading: HTMLElement | null) => {
      if (!heading || !navigated) return;
      const handled = focusedPathRef.current === pathname;
      if (handled && !wasReplaced(focusedHeadingRef.current)) return;
      focusedPathRef.current = pathname;
      focusedHeadingRef.current = heading;
      heading.focus();
    },
    [pathname, navigated],
  );
};
