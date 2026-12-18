import { createContext, use, useRef, useState, type ReactNode } from 'react';
import type { LatLon } from '../types';

export type NearMeStatus = 'idle' | 'locating' | 'denied' | 'unavailable';

export interface NearMeValue {
  near: LatLon | null;
  status: NearMeStatus;
  /** Asks the browser where the visitor is. Resolves to null, with `status` saying why, when it cannot. */
  locate: () => Promise<LatLon | null>;
  dismiss: () => void;
}

export const LOCATE_TIMEOUT_MS = 10_000;
// A fix up to ten minutes old is fine for ordering parks by distance.
const LOCATE_MAX_AGE_MS = 10 * 60 * 1000;
export const PERMISSION_DENIED = 1;
const COORDINATE_DECIMALS = 100;

// About a kilometre: the server needs no more to order parks.
const rounded = (degrees: number) =>
  Math.round(degrees * COORDINATE_DECIMALS) / COORDINATE_DECIMALS;

const NearMeContext = createContext<NearMeValue | null>(null);

export const useNearMe = (): NearMeValue => {
  const value = use(NearMeContext);
  if (!value) throw new Error('useNearMe must be used within a NearMeProvider');
  return value;
};

interface NearMeProviderProps {
  children: ReactNode;
  geolocation?: Pick<Geolocation, 'getCurrentPosition'>;
}

/** Holds the visitor's rounded location in memory only; nothing is stored, put in a URL or logged. */
export const NearMeProvider = ({
  children,
  geolocation = navigator.geolocation,
}: NearMeProviderProps) => {
  const [near, setNear] = useState<LatLon | null>(null);
  const [status, setStatus] = useState<NearMeStatus>('idle');
  const latestAttempt = useRef(0);

  // A request that settles after a newer one, or after dismiss, must not change the notice.
  const settle = (attempt: number, next: NearMeStatus) => {
    if (attempt === latestAttempt.current) setStatus(next);
  };

  const locate = () =>
    new Promise<LatLon | null>((resolve) => {
      const attempt = ++latestAttempt.current;
      if (!geolocation) {
        settle(attempt, 'unavailable');
        return resolve(null);
      }
      setStatus('locating');
      geolocation.getCurrentPosition(
        ({ coords }) => {
          const fix = {
            lat: rounded(coords.latitude),
            lon: rounded(coords.longitude),
          };
          setNear(fix);
          settle(attempt, 'idle');
          resolve(fix);
        },
        ({ code }) => {
          settle(
            attempt,
            code === PERMISSION_DENIED ? 'denied' : 'unavailable',
          );
          resolve(null);
        },
        { timeout: LOCATE_TIMEOUT_MS, maximumAge: LOCATE_MAX_AGE_MS },
      );
    });

  return (
    <NearMeContext
      value={{
        near,
        status,
        locate,
        dismiss: () => {
          latestAttempt.current++;
          setStatus('idle');
        },
      }}
    >
      {children}
    </NearMeContext>
  );
};
