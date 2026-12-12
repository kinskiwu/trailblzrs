import { Link } from 'react-router';
import { formatDateRange, startsInLabel, tripTitle } from '../lib/tripLabel';
import { useTrip } from '../queries/trips';
import type { TripSummary } from '../types';
import { IconCar, IconClock } from './icons';
import PhotoCard, { GlassPill } from './PhotoCard';
import styles from './TripCard.module.css';

interface TripCardProps {
  summary: TripSummary;
  height: number;
  fetchIfMissing: boolean;
}

const TripCard = ({ summary, height, fetchIfMissing }: TripCardProps) => {
  const { data: trip } = useTrip(summary.tripId, fetchIfMissing);

  const startsIn = startsInLabel(summary.startDate, summary.endDate);
  const parkCount = `${summary.parkCount} ${summary.parkCount === 1 ? 'park' : 'parks'}`;
  const title = tripTitle(summary);
  const when =
    startsIn?.toLowerCase() ??
    (summary.name
      ? formatDateRange(summary.startDate, summary.endDate)
      : undefined);
  const accessibleName = [title, when, parkCount, trip?.vehicle?.label]
    .filter(Boolean)
    .join(', ');

  return (
    <Link
      to={`/trips/${summary.tripId}`}
      className={styles.card}
      aria-label={accessibleName}
    >
      <PhotoCard
        image={summary.coverImage}
        title={title}
        subtitle={parkCount}
        badge={
          <>
            {startsIn && (
              <GlassPill>
                <IconClock />
                {startsIn}
              </GlassPill>
            )}
            {trip?.vehicle && (
              <GlassPill>
                <IconCar />
                {trip.vehicle.label}
              </GlassPill>
            )}
          </>
        }
        height={height}
      />
    </Link>
  );
};

export default TripCard;
