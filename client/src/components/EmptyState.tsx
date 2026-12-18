import type { Ref } from 'react';
import { Link } from 'react-router';
import CatArt, { type CatArtName } from './CatArt';
import styles from './EmptyState.module.css';

export type EmptyStateAction = { label: string; disabled?: boolean } & (
  { to: string } | { onClick: () => void }
);

type EmptyStateSize = 'full' | 'small' | 'compact' | 'inline';

const ART_SIZE: Record<EmptyStateSize, number> = {
  full: 160,
  small: 120,
  compact: 72,
  inline: 64,
};

interface EmptyStateProps {
  size: EmptyStateSize;
  art?: CatArtName;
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
  art,
  heading,
  body,
  action,
  headingLevel: Heading = 'h2',
  headingRef,
}: EmptyStateProps) => (
  <div className={`${styles.empty} ${styles[size]}`}>
    {art && (
      <CatArt
        cat={art}
        size={ART_SIZE[size]}
      />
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
