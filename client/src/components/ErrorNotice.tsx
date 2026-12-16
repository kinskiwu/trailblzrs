import type { ReactNode, Ref } from 'react';
import { loadFailureKind, type LoadFailureKind } from '../lib/loadFailureKind';
import { useIsOnline } from '../lib/useIsOnline';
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

interface ErrorNoticeProps {
  subject: string;
  error: unknown;
  onRetry: () => void;
  retryDisabled?: boolean;
  titleRef?: Ref<HTMLHeadingElement>;
  className?: string;
  children?: ReactNode;
}

const ErrorNotice = ({
  subject,
  error,
  onRetry,
  retryDisabled,
  titleRef,
  className,
  children,
}: ErrorNoticeProps) => {
  const kind = loadFailureKind(error, useIsOnline());
  const { title, body } = COPY[kind](subject);

  return (
    <div
      role={kind === 'offline' ? 'status' : 'alert'}
      className={`${styles.notice} ${styles[kind]} ${className ?? ''}`}
    >
      <h2
        ref={titleRef}
        tabIndex={-1}
        className={styles.title}
      >
        {title}
      </h2>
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
