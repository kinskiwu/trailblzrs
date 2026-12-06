import { Link } from 'react-router';
import { formatDateRange, startsInLabel } from '../lib/tripLabel';
import { tripTotals } from '../lib/tripTotals';
import { useParksByIds } from '../queries/parks';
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
  const firstParkId = trip?.tripDetails[0]?.parkDetails[0]?.parkId;
  const { data: parks = [] } = useParksByIds(firstParkId ? [firstParkId] : []);

  const startsIn = startsInLabel(summary.startDate, summary.endDate);
  const miles = trip?.route && tripTotals(trip.route).miles;
  const parkCount = `${summary.parkCount} ${summary.parkCount === 1 ? 'park' : 'parks'}`;

  return (
    <Link
      to={`/trips/${summary.tripId}`}
      className={styles.card}
    >
      <PhotoCard
        image={parks[0]?.image}
        title={formatDateRange(summary.startDate, summary.endDate)}
        subtitle={
          miles
            ? `${parkCount} · ${Math.round(miles).toLocaleString('en-US')} mi`
            : parkCount
        }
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
