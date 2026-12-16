import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { isPastTrip } from '../lib/tripLabel';
import { useIsOnline } from '../lib/useIsOnline';
import { usePageHeading } from '../lib/usePageHeading';
import {
  MAX_PREFETCHED_TRIPS,
  usePrefetchTrips,
  useRestoreTrip,
  useTripList,
} from '../queries/trips';
import type { TripSummary } from '../types';
import AccountSheet from '../components/AccountSheet';
import EmptyStateArt from '../components/EmptyStateArt';
import ErrorNotice from '../components/ErrorNotice';
import { IconPlus } from '../components/icons';
import LoadingSkeleton from '../components/LoadingSkeleton';
import OfflineNotice from '../components/OfflineNotice';
import RadioGroup from '../components/RadioGroup';
import TripCard from '../components/TripCard';
import styles from './TripList.module.css';

type Filter = 'upcoming' | 'past';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
];

const FULL_CARD_COUNT = 2;
const FULL_CARD_HEIGHT = 210;
const COMPACT_CARD_HEIGHT = 150;

const byStartDate = (a: TripSummary, b: TripSummary) =>
  a.startDate.localeCompare(b.startDate);

const tripsFor = (trips: TripSummary[], filter: Filter) => {
  const past = filter === 'past';
  const shown = trips.filter((trip) => isPastTrip(trip.endDate) === past);
  return past ? shown.sort(byStartDate).reverse() : shown.sort(byStartDate);
};

const deletedTripOf = (state: unknown) => {
  const deleted = (
    state as { deletedTrip?: { tripId?: unknown; name?: unknown } } | null
  )?.deletedTrip;
  return typeof deleted?.tripId === 'string'
    ? {
        tripId: deleted.tripId,
        name: typeof deleted.name === 'string' ? deleted.name : undefined,
      }
    : undefined;
};

const UndoBar = ({ tripId, name }: { tripId: string; name?: string }) => {
  const navigate = useNavigate();
  const online = useIsOnline();
  const restoreTrip = useRestoreTrip();
  return (
    <div
      role='status'
      className={styles.undo}
    >
      <p>
        {name ? `Deleted "${name}".` : 'Deleted trip.'}
        {restoreTrip.isError && " Couldn't restore. Try again."}
      </p>
      <button
        type='button'
        disabled={!online || restoreTrip.isPending}
        onClick={() =>
          restoreTrip.mutate(tripId, {
            onSuccess: () => navigate('/trips', { replace: true, state: null }),
          })
        }
      >
        Undo
      </button>
    </div>
  );
};

const TripList = () => {
  const { data, isPending, error, refetch } = useTripList();
  const online = useIsOnline();
  const deletedTrip = deletedTripOf(useLocation().state);
  const [filter, setFilter] = useState<Filter>('upcoming');
  usePrefetchTrips(data?.map((trip) => trip.tripId) ?? [], online);
  const headingRef = usePageHeading('My trips');

  const undoBar = deletedTrip && (
    <UndoBar
      key={deletedTrip.tripId}
      {...deletedTrip}
    />
  );

  if (error && !data) {
    return (
      <>
        {undoBar}
        <ErrorNotice
          subject='your trips'
          error={error}
          onRetry={() => void refetch()}
          titleRef={headingRef}
          className={styles.errorNotice}
        />
      </>
    );
  }
  if (isPending)
    return (
      <div className={styles.screen}>
        <LoadingSkeleton
          variant='trip-card'
          label='Loading your trips'
          focusRef={headingRef}
        />
      </div>
    );

  const shown = tripsFor(data, filter);
  const prefetchedIds = new Set(
    data.slice(0, MAX_PREFETCHED_TRIPS).map((trip) => trip.tripId),
  );

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>
            {shown.length} {shown.length === 1 ? 'trip' : 'trips'}
          </p>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className={styles.title}
          >
            My trips
          </h1>
        </div>
        <div className={styles.actions}>
          <AccountSheet />
          <Link
            to='/'
            className={styles.add}
            aria-label='New trip'
          >
            <IconPlus />
          </Link>
        </div>
      </header>

      {undoBar}

      {data.length > 0 && (
        <RadioGroup
          className={styles.chips}
          label='Show trips'
          options={FILTERS}
          value={filter}
          onChange={setFilter}
        />
      )}

      {data.length === 0 && (
        <div className={`${styles.empty} ${styles.noTrips}`}>
          <EmptyStateArt />
          <p>No trips yet</p>
          <Link to='/parks'>Pick some parks</Link>
        </div>
      )}
      {data.length > 0 && shown.length === 0 && (
        <p className={styles.empty}>No {filter} trips.</p>
      )}
      <ul className={styles.list}>
        {shown.map((trip, index) => (
          <li key={trip.tripId}>
            <TripCard
              summary={trip}
              fetchIfMissing={!prefetchedIds.has(trip.tripId)}
              height={
                index < FULL_CARD_COUNT ? FULL_CARD_HEIGHT : COMPACT_CARD_HEIGHT
              }
            />
          </li>
        ))}
      </ul>
      {!online && <OfflineNotice className={styles.offline} />}
    </div>
  );
};

export default TripList;
