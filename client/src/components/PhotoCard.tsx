import type { ReactNode } from 'react';
import styles from './PhotoCard.module.css';

interface PhotoCardProps {
  image?: string;
  credit?: string;
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  action?: ReactNode;
  height: number;
}

export const GlassPill = ({ children }: { children: ReactNode }) => (
  <span className={styles.pill}>{children}</span>
);

const PhotoCard = ({
  image,
  credit,
  title,
  subtitle,
  badge,
  action,
  height,
}: PhotoCardProps) => (
  <div
    className={styles.card}
    style={{ height }}
  >
    {image ? (
      <img
        className={styles.image}
        src={image}
        alt={title}
        loading='lazy'
      />
    ) : (
      <div className={styles.fallback}>{title}</div>
    )}
    <div className={styles.shade} />
    {badge && <div className={styles.top}>{badge}</div>}
    <div className={styles.bottom}>
      <div className={styles.text}>
        <h3 className={styles.title}>{title}</h3>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {credit && <small className={styles.credit}>{credit}</small>}
      </div>
      {action}
    </div>
  </div>
);

export default PhotoCard;
