import { useEffect, useState, type ReactNode } from 'react';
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
  const [lastUserId, setLastUserId] = useState<string | null>(null);
  const userId = user?.userId ?? null;
  const userChanged =
    userId !== null && lastUserId !== null && userId !== lastUserId;

  useEffect(() => {
    if (userId === null) return;
    if (userChanged) resetDraft();
    setLastUserId(userId);
  }, [userId, userChanged, resetDraft]);

  // Render nothing until the effect has reset the draft, so the new user never sees the old one.
  if (userChanged) return null;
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
