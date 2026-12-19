import type { ReactNode } from 'react';
import styles from './PhotoCard.module.css';

interface PhotoCardProps {
  image?: string;
  imageSrcSet?: string;
  imageSizes?: string;
  slices?: string[];
  imageAlt?: string;
  credit?: string;
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  action?: ReactNode;
  height: number;
  onOpen?: () => void;
  priority?: boolean;
}

export const GlassPill = ({ children }: { children: ReactNode }) => (
  <span className={styles.pill}>{children}</span>
);

const PhotoCard = ({
  image,
  imageSrcSet,
  imageSizes,
  slices,
  imageAlt = '',
  credit,
  title,
  subtitle,
  badge,
  action,
  height,
  onOpen,
  priority,
}: PhotoCardProps) => (
  <div
    className={styles.card}
    style={{ height }}
  >
    {slices ? (
      <div className={styles.slices}>
        {slices.map((slice, index) => (
          <img
            // eslint-disable-next-line @eslint-react/no-array-index-key -- two parks can share a photo, so the URL is not unique
            key={index}
            className={styles.slice}
            src={slice}
            alt=''
            loading='lazy'
          />
        ))}
      </div>
    ) : image ? (
      <img
        className={styles.image}
        src={image}
        srcSet={imageSrcSet}
        sizes={imageSizes}
        alt={imageAlt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
      />
    ) : (
      <div className={styles.fallback} />
    )}
    <div className={styles.shade} />
    {onOpen && (
      <button
        type='button'
        className={styles.open}
        aria-label={`${title} details`}
        onClick={onOpen}
      />
    )}
    {badge != null && <div className={styles.top}>{badge}</div>}
    <div className={styles.bottom}>
      <div className={styles.text}>
        <h2 className={styles.title}>{title}</h2>
        {subtitle != null && <p className={styles.subtitle}>{subtitle}</p>}
        {credit && <small className={styles.credit}>{credit}</small>}
      </div>
      {action}
    </div>
  </div>
);

export default PhotoCard;
