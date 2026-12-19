import { Link } from 'react-router';
import {
  TRIP_CARD_IMAGE_WIDTH,
  TRIP_CARD_IMAGE_WIDTHS,
  npsImageSrcSet,
  npsImageUrl,
} from '../lib/npsImage';
import {
  daysUntil,
  formatDateRange,
  startsInLabel,
  tripTitle,
} from '../lib/tripLabel';
import type { TripSummary } from '../types';
import { IconCar, IconClock } from './icons';
import PhotoCard, { GlassPill } from './PhotoCard';
import TripCardDelete from './TripCardDelete';
import styles from './TripCard.module.css';

// Card width: `.screen` in TripList.module.css caps at 1200 px with a 20 px `--gutter` each side; the list is two columns from 768 px and three from 1024 px, with 12 px gaps.
const TRIP_CARD_SIZES =
  '(min-width: 1024px) calc((min(100vw, 1200px) - 64px) / 3), (min-width: 768px) calc((100vw - 52px) / 2), calc(100vw - 40px)';

interface TripCardProps {
  summary: TripSummary;
  height: number;
}

const TripCard = ({ summary, height }: TripCardProps) => {
  const startsIn = startsInLabel(summary.startDate, summary.endDate);
  const parkCount = `${summary.parkCount} ${summary.parkCount === 1 ? 'park' : 'parks'}`;
  const title = tripTitle(summary);
  const dates =
    summary.name && summary.startDate
      ? formatDateRange(summary.startDate, summary.endDate)
      : undefined;
  const subtitle = dates ? `${dates} · ${parkCount}` : parkCount;
  const accessibleName = [
    title,
    startsIn?.toLowerCase(),
    dates,
    parkCount,
    summary.vehicleLabel,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className={styles.cardWrap}>
      <Link
        to={`/trips/${summary.tripId}`}
        className={styles.card}
        aria-label={accessibleName}
      >
        <PhotoCard
          image={
            summary.coverImage &&
            npsImageUrl(summary.coverImage, TRIP_CARD_IMAGE_WIDTH)
          }
          imageSrcSet={
            summary.coverImage &&
            npsImageSrcSet(summary.coverImage, TRIP_CARD_IMAGE_WIDTHS)
          }
          imageSizes={TRIP_CARD_SIZES}
          title={title}
          subtitle={subtitle}
          badge={
            <span className={styles.badges}>
              {startsIn && (
                <GlassPill>
                  <IconClock />
                  {startsIn}
                </GlassPill>
              )}
              {summary.vehicleLabel && (
                <GlassPill>
                  <IconCar />
                  {summary.vehicleLabel}
                </GlassPill>
              )}
            </span>
          }
          action={<span className={styles.menuSpace} />}
          height={height}
        />
      </Link>
      <TripCardDelete
        tripId={summary.tripId}
        title={title}
      />
    </div>
  );
};

export const TodayCard = ({ summary }: { summary: TripSummary }) => {
  const dayNumber = 1 - daysUntil(summary.startDate);
  const dayCount =
    daysUntil(summary.endDate) - daysUntil(summary.startDate) + 1;
  return (
    <section
      aria-label='Today'
      className={styles.today}
    >
      <div>
        <h2>Today</h2>
        <p className={styles.todayTitle}>{tripTitle(summary)}</p>
        <p className={styles.todayDay}>{`Day ${dayNumber} of ${dayCount}`}</p>
      </div>
      <Link
        to={`/trips/${summary.tripId}?day=today`}
        className={styles.openToday}
      >
        Open today
      </Link>
    </section>
  );
};

export default TripCard;
