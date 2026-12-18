import type { Ref } from 'react';
import { Link } from 'react-router';
import EmptyStateArt from './EmptyStateArt';
import styles from './EmptyState.module.css';

export type EmptyStateAction = { label: string; disabled?: boolean } & (
  { to: string } | { onClick: () => void }
);

interface EmptyStateProps {
  size: 'full' | 'small' | 'compact' | 'inline';
  heading: string;
  body?: string;
  action?: EmptyStateAction;
  headingLevel?: 'h1' | 'h2';
  headingRef?: Ref<HTMLHeadingElement>;
}

const Action = ({ action }: { action: EmptyStateAction }) =>
  'to' in action ? (
    <Link
      to={action.to}
      className={styles.action}
    >
      {action.label}
    </Link>
  ) : (
    <button
      type='button'
      className={styles.action}
      disabled={action.disabled}
      onClick={action.onClick}
    >
      {action.label}
    </button>
  );

const EmptyState = ({
  size,
  heading,
  body,
  action,
  headingLevel: Heading = 'h2',
  headingRef,
}: EmptyStateProps) => (
  <div className={`${styles.empty} ${styles[size]}`}>
    {(size === 'full' || size === 'small') && (
      <EmptyStateArt small={size === 'small'} />
    )}
    {size === 'inline' ? (
      <p className={styles.heading}>{heading}</p>
    ) : (
      <Heading
        ref={headingRef}
        tabIndex={headingRef ? -1 : undefined}
        className={styles.heading}
      >
        {heading}
      </Heading>
    )}
    {body && <p className={styles.body}>{body}</p>}
    {action && size !== 'inline' && <Action action={action} />}
  </div>
);

export default EmptyState;
