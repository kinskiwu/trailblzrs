import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router';

export const useSheetHistoryEntry = (enabled: boolean, onClose: () => void) => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const baseKey = useRef<string | null>(null);
  const ownKey = useRef<string | null>(null);
  const seenKeys = useRef(new Set<string>());
  const lastKey = useRef(location.key);
  const latest = useRef({ location, navigate, onClose });

  useEffect(() => {
    latest.current = { location, navigate, onClose };
  });

  useEffect(() => {
    if (!enabled) return;
    if (baseKey.current === null) {
      const { pathname, search, hash, state, key } = latest.current.location;
      baseKey.current = key;
      void navigate(`${pathname}${search}${hash}`, {
        state: { ...(state as object | null), sheetEntry: true },
      });
    }
  }, [enabled, navigate]);

  useEffect(() => {
    if (!enabled || baseKey.current === null) return;
    const { key } = location;
    const previousKey = lastKey.current;
    lastKey.current = key;
    if (ownKey.current === null) {
      if (key === baseKey.current) return;
      ownKey.current = key;
      seenKeys.current.add(key);
      return;
    }
    if (seenKeys.current.has(key)) return;
    if (navigationType === 'POP') {
      latest.current.onClose();
      return;
    }
    seenKeys.current.add(key);
    if (navigationType === 'REPLACE' && previousKey === ownKey.current) {
      ownKey.current = key;
    }
  }, [enabled, location, navigationType]);

  return () => {
    if (enabled && location.key === ownKey.current) void navigate(-1);
    else onClose();
  };
};
