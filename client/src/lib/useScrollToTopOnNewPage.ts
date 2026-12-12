import { useLayoutEffect, useRef } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router';

/** Scrolls to the top when a PUSH or REPLACE opens a new path; POP is left to the browser's own restoration. */
export const useScrollToTopOnNewPage = () => {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const lastPathnameRef = useRef(pathname);

  useLayoutEffect(() => {
    if (lastPathnameRef.current === pathname) return;
    lastPathnameRef.current = pathname;
    if (navigationType === NavigationType.Pop) return;
    window.scrollTo(0, 0);
  }, [pathname, navigationType]);
};
