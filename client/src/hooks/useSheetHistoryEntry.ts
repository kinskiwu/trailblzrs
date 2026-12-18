import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router';

export const useSheetHistoryEntry = (enabled: boolean, onClose: () => void) => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const baseKeyRef = useRef<string | null>(null);
  const ownKeyRef = useRef<string | null>(null);
  const seenKeysRef = useRef(new Set<string>());
  const lastKeyRef = useRef(location.key);
  const latestRef = useRef({ location, navigate, onClose });

  useEffect(() => {
    latestRef.current = { location, navigate, onClose };
  });

  useEffect(() => {
    if (!enabled) return;
    if (baseKeyRef.current === null) {
      const { pathname, search, hash, state, key } = latestRef.current.location;
      baseKeyRef.current = key;
      void navigate(`${pathname}${search}${hash}`, {
        state: { ...(state as object | null), sheetEntry: true },
      });
    }
  }, [enabled, navigate]);

  useEffect(() => {
    if (!enabled || baseKeyRef.current === null) return;
    const { key } = location;
    const previousKey = lastKeyRef.current;
    lastKeyRef.current = key;
    if (ownKeyRef.current === null) {
      if (key === baseKeyRef.current) return;
      ownKeyRef.current = key;
      seenKeysRef.current.add(key);
      return;
    }
    if (seenKeysRef.current.has(key)) return;
    if (navigationType === 'POP') {
      latestRef.current.onClose();
      return;
    }
    seenKeysRef.current.add(key);
    if (navigationType === 'REPLACE' && previousKey === ownKeyRef.current) {
      ownKeyRef.current = key;
    }
  }, [enabled, location, navigationType]);

  return () => {
    if (enabled && location.key === ownKeyRef.current) void navigate(-1);
    else onClose();
  };
};
