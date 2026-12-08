import { useEffect, useRef, type ReactNode } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { isNetworkError } from '../lib/isNetworkError';
import { useIsOnline } from '../lib/useIsOnline';
import SignIn from '../pages/SignIn';
import { useSession } from '../queries/auth';
import { IconCloudOff } from './icons';
import styles from './AuthGate.module.css';

const OFFLINE_NOTE = 'Offline: showing the last copy loaded on this device';

const AuthGate = ({ children }: { children: ReactNode }) => {
  const { data: user, error, isPending } = useSession();
  const online = useIsOnline();
  const { resetDraft } = useTripDraft();
  const lastUserId = useRef<string | null>(null);
  const userId = user?.userId;

  useEffect(() => {
    if (!userId) return;
    if (lastUserId.current && lastUserId.current !== userId) resetDraft();
    lastUserId.current = userId;
  }, [userId, resetDraft]);

  if (user) return children;
  if (user === null) return <SignIn />;
  if (isPending)
    return (
      <p
        role='status'
        className={styles.loading}
      >
        Loading...
      </p>
    );
  if (!isNetworkError(error)) return <SignIn />;

  return (
    <>
      {/* the pages show their own note while the browser is offline */}
      {online && (
        <p
          role='status'
          className={styles.offline}
        >
          <IconCloudOff />
          {OFFLINE_NOTE}
        </p>
      )}
      {children}
    </>
  );
};

export default AuthGate;
