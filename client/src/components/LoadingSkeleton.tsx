import type { CSSProperties, ReactNode, Ref } from 'react';
import {
  COMPACT_CARD_HEIGHT,
  FULL_CARD_COUNT,
  FULL_CARD_HEIGHT,
} from '../lib/tripCardSize';
import styles from './LoadingSkeleton.module.css';

export type SkeletonVariant =
  'app' | 'trip-card' | 'park-card' | 'map' | 'itinerary';

const TRIP_CARDS = Array.from({ length: FULL_CARD_COUNT + 1 }, (_, index) => ({
  id: index,
  height: index < FULL_CARD_COUNT ? FULL_CARD_HEIGHT : COMPACT_CARD_HEIGHT,
}));

const Block = ({
  className,
  style,
}: {
  className: string;
  style?: CSSProperties;
}) => (
  <span
    className={`${styles.block} ${className}`}
    style={style}
  />
);

const VARIANTS: Record<SkeletonVariant, ReactNode> = {
  app: (
    <>
      <Block className={styles.title} />
      <Block className={styles.photo} />
      <Block className={styles.line} />
    </>
  ),
  'trip-card': TRIP_CARDS.map(({ id, height }) => (
    <Block
      key={id}
      className={styles.tripCard}
      style={{ height }}
    />
  )),
  'park-card': (
    <>
      <Block className={styles.photo} />
      <Block className={styles.line} />
      <Block className={styles.shortLine} />
      <Block className={styles.row} />
      <Block className={styles.row} />
    </>
  ),
  map: <Block className={styles.map} />,
  itinerary: (
    <>
      <Block className={styles.cover} />
      <Block className={styles.title} />
      <Block className={styles.shortLine} />
      <Block className={styles.row} />
      <Block className={styles.row} />
      <Block className={styles.map} />
    </>
  ),
};

interface LoadingSkeletonProps {
  variant: SkeletonVariant;
  label: string;
  focusRef?: Ref<HTMLDivElement>;
  className?: string;
}

const LoadingSkeleton = ({
  variant,
  label,
  focusRef,
  className,
}: LoadingSkeletonProps) => (
  <div
    ref={focusRef}
    tabIndex={focusRef ? -1 : undefined}
    role='status'
    aria-label={label}
    className={className ? `${styles.skeleton} ${className}` : styles.skeleton}
  >
    {VARIANTS[variant]}
  </div>
);

export default LoadingSkeleton;
