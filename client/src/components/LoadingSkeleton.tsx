import type { CSSProperties, ReactNode, Ref } from 'react';
import styles from './LoadingSkeleton.module.css';

export type SkeletonVariant =
  'app' | 'trip-card' | 'park-card' | 'map' | 'itinerary';

// The heights of the two full cards and the compact card on My trips.
const TRIP_CARD_HEIGHTS = [210, 210, 150];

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
  'trip-card': TRIP_CARD_HEIGHTS.map((height, index) => (
    <Block
      key={index}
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
}

const LoadingSkeleton = ({
  variant,
  label,
  focusRef,
}: LoadingSkeletonProps) => (
  <div
    ref={focusRef}
    tabIndex={focusRef ? -1 : undefined}
    role='status'
    aria-label={label}
    className={styles.skeleton}
  >
    {VARIANTS[variant]}
  </div>
);

export default LoadingSkeleton;
