import { Link } from 'react-router';
import {
  CARD_IMAGE_WIDTH,
  COVER_IMAGE_WIDTHS,
  TRIP_CARD_IMAGE_WIDTH,
  TRIP_CARD_IMAGE_WIDTHS,
  npsImageSrcSet,
  npsImageUrl,
} from '../lib/npsImage';
import {
  daysUntil,
  formatDateRange,
  startsInLabel,
  todayIso,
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

const photosOf = ({ parkImages, coverImage }: TripSummary) =>
  parkImages?.length ? parkImages : coverImage ? [coverImage] : [];

/** The photo of the first park visited today, or of the last park visited before it on a drive-home day. */
const todayPhoto = (summary: TripSummary, today: string) => {
  const visited = (summary.dayImages ?? []).filter(({ date }) => date <= today);
  return visited.at(-1)?.image ?? photosOf(summary)[0];
};

// The Today card spans the list column: full width on a phone, up to the 1200 px `.screen` cap.
const TODAY_CARD_SIZES = '(min-width: 1240px) 1200px, calc(100vw - 40px)';

interface TripCardProps {
  summary: TripSummary;
  height: number;
}

const TripCard = ({ summary, height }: TripCardProps) => {
  const startsIn = startsInLabel(summary.startDate, summary.endDate);
  const parkCount = `${summary.parkCount} ${summary.parkCount === 1 ? 'park' : 'parks'}`;
  const title = tripTitle(summary);
  const photos = photosOf(summary);
  const [photo] = photos;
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
          slices={
            photos.length > 1
              ? photos.map((image) => npsImageUrl(image, TRIP_CARD_IMAGE_WIDTH))
              : undefined
          }
          image={photo && npsImageUrl(photo, TRIP_CARD_IMAGE_WIDTH)}
          imageSrcSet={photo && npsImageSrcSet(photo, TRIP_CARD_IMAGE_WIDTHS)}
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
  const photo = todayPhoto(summary, todayIso());
  return (
    <section
      aria-label='Today'
      className={photo ? `${styles.today} ${styles.todayPhoto}` : styles.today}
    >
      {photo && (
        <img
          className={styles.todayImage}
          src={npsImageUrl(photo, CARD_IMAGE_WIDTH)}
          srcSet={npsImageSrcSet(photo, COVER_IMAGE_WIDTHS)}
          sizes={TODAY_CARD_SIZES}
          alt=''
        />
      )}
      <div className={styles.todayText}>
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
