import pThrottle from 'p-throttle';

export type Throttle = <T>(fn: () => Promise<T>) => Promise<T>;

export const createThrottle = (minIntervalMs: number): Throttle =>
  pThrottle({ limit: 1, interval: minIntervalMs, strict: true })(
    <T>(fn: () => Promise<T>) => fn(),
  );
