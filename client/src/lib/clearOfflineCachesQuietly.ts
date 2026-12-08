import { clearOfflineCaches } from './clearOfflineCaches';

const CLEAR_TIMEOUT_MS = 3000;

// Fails open: a clear that rejects or hangs must not block the user. The error is dropped because it may carry request details.
export const clearOfflineCachesQuietly = (
  clear: () => Promise<void> = clearOfflineCaches,
  timeoutMs = CLEAR_TIMEOUT_MS,
): Promise<void> =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    clear()
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(timer);
        resolve();
      });
  });
