import type { ReactNode } from 'react';
import { loadFailureKind, type LoadFailureKind } from '../lib/loadFailureKind';
import { useSessionUnreachable } from '../contexts/SessionUnreachableContext';
import { useIsOnline } from '../lib/useIsOnline';
import CatArt, { type CatArtName } from './CatArt';
import styles from './ErrorNotice.module.css';

const capitalized = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

const COPY: Record<
  LoadFailureKind,
  (subject: string) => { title: string; body: string }
> = {
  offline: (subject) => ({
    title: 'Not saved on this phone yet',
    body: `Connect to load ${subject}.`,
  }),
  server: (subject) => ({
    title: `${capitalized(subject)} won't load right now`,
    body: 'Trailblzrs is having trouble. Try again in a minute.',
  }),
  unknown: (subject) => ({
    title: `Couldn't load ${subject}`,
    body: 'Check your connection, then try again.',
  }),
};

const CAT: Record<LoadFailureKind, CatArtName> = {
  offline: 'asleep',
  server: 'fixing',
  unknown: 'unplugged',
};

const announceRole = (kind: LoadFailureKind) =>
  kind === 'offline' ? 'status' : 'alert';

interface ErrorNoticeProps {
  subject: string;
  error: unknown;
  onRetry: () => void;
  retryDisabled?: boolean;
  className?: string;
  children?: ReactNode;
}

const ErrorNotice = ({
  subject,
  error,
  onRetry,
  retryDisabled,
  className,
  children,
}: ErrorNoticeProps) => {
  const online = useIsOnline();
  const sessionUnreachable = useSessionUnreachable();
  const kind = loadFailureKind(error, online && !sessionUnreachable);
  const { title, body } = COPY[kind](subject);

  return (
    <div
      role={announceRole(kind)}
      className={[
        styles.notice,
        kind === 'offline' && styles.offline,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <CatArt
        cat={CAT[kind]}
        size={72}
      />
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.body}>{body}</p>
      <div className={styles.actions}>
        <button
          type='button'
          className={styles.retry}
          disabled={retryDisabled}
          onClick={onRetry}
        >
          Try again
        </button>
        {children}
      </div>
    </div>
  );
};

export default ErrorNotice;
