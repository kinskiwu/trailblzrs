import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';
import { SessionUnreachableContext } from '../contexts/SessionUnreachableContext';
import { useTripDraft } from '../contexts/TripDraftContext';
import { applyTheme } from '../lib/applyTheme';
import { clearOfflineCachesQuietly } from '../lib/clearOfflineCachesQuietly';
import { isNetworkError } from '../lib/isNetworkError';
import { isServerError } from '../lib/isServerError';
import { useIsOnline } from '../lib/useIsOnline';
import Landing from '../pages/Landing';
import { clearUserData, useSession } from '../queries/auth';
import LoadingSkeleton from './LoadingSkeleton';
import OfflineNotice from './OfflineNotice';
import styles from './AuthGate.module.css';

// These routes show the offline note themselves.
const ROUTES_WITH_OWN_OFFLINE_NOTE = '/trips';

const UNKNOWN_USER = Symbol('unknown user');
type SeenUser = string | typeof UNKNOWN_USER | null;

const AuthGate = ({ children }: { children: ReactNode }) => {
  const { data: user, error, isPending } = useSession();
  const online = useIsOnline();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const { clearPicks } = useTripDraft();
  const [seenUser, setSeenUser] = useState<SeenUser>(null);
  const clearingForRef = useRef<string | null>(null);
  const userId = user?.userId ?? null;
  const theme = user?.theme ?? 'system';
  const unreachable =
    !user &&
    user !== null &&
    !isPending &&
    (isNetworkError(error) || isServerError(error));
  const userChanged =
    userId !== null && seenUser !== null && userId !== seenUser;

  // shortcut: the saved theme arrives with the session, so each load shows System first; upgrade if the theme can ship in the page.
  useEffect(() => applyTheme(theme), [theme]);

  // For a session ended elsewhere; sign-out and a 401 clear for a user seen here.
  useEffect(() => {
    if (user === null && typeof seenUser !== 'string')
      void clearOfflineCachesQuietly();
  }, [user, seenUser]);

  useEffect(() => {
    if (unreachable) {
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- tracks the signed-in user across auth query results
      setSeenUser((seen) => seen ?? UNKNOWN_USER);
      return;
    }
    if (userId === null) return;
    if (!userChanged) {
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- tracks the signed-in user across auth query results
      setSeenUser(userId);
      return;
    }
    if (seenUser !== UNKNOWN_USER) {
      // Signing in has already cleared the caches.
      clearPicks();
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- tracks the signed-in user across auth query results
      setSeenUser(userId);
      return;
    }
    if (clearingForRef.current === userId) return;
    clearingForRef.current = userId;
    // The last user is unknown after an offline start, so the caches go but a draft made then stays.
    clearUserData(queryClient);
    void clearOfflineCachesQuietly().then(() => {
      clearingForRef.current = null;
      setSeenUser(userId);
    });
  }, [unreachable, userId, userChanged, seenUser, queryClient, clearPicks]);

  // Render nothing until the old user's data is gone, so the new user never sees it.
  if (userChanged) return null;
  if (user) return children;
  if (user === null) return <Landing />;
  if (isPending)
    return (
      <div className={styles.loading}>
        <LoadingSkeleton
          variant='app'
          label='Opening Roadies'
        />
      </div>
    );
  if (!unreachable) return <Landing />;

  const serverDown = isServerError(error);
  const pageShowsOwnNote =
    !serverDown && !online && pathname.startsWith(ROUTES_WITH_OWN_OFFLINE_NOTE);

  return (
    <>
      {!pageShowsOwnNote && (
        <OfflineNotice
          reason={serverDown ? 'server' : 'offline'}
          className={styles.offline}
        />
      )}
      <SessionUnreachableContext value={true}>
        {children}
      </SessionUnreachableContext>
    </>
  );
};

export default AuthGate;
