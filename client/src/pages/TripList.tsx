import { useState, type ComponentProps, type Ref } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { isInProgress, isPastTrip } from '../lib/tripLabel';
import { useIsOnline } from '../lib/useIsOnline';
import { usePageHeading } from '../lib/usePageHeading';
import {
  useCreateTrip,
  usePrefetchTrips,
  useRestoreTrip,
  useTripList,
} from '../queries/trips';
import type { TripSummary } from '../types';
import AccountSheet from '../components/AccountSheet';
import EmptyState from '../components/EmptyState';
import ErrorNotice from '../components/ErrorNotice';
import { IconPlus } from '../components/icons';
import LoadingSkeleton from '../components/LoadingSkeleton';
import {
  COMPACT_CARD_HEIGHT,
  FULL_CARD_COUNT,
  FULL_CARD_HEIGHT,
} from '../lib/tripCardSize';
import OfflineNotice from '../components/OfflineNotice';
import RadioGroup from '../components/RadioGroup';
import TripCard, { TodayCard } from '../components/TripCard';
import styles from './TripList.module.css';

type Filter = 'upcoming' | 'past';

const NO_TRIPS_STATE: Record<Filter, ComponentProps<typeof EmptyState>> = {
  upcoming: {
    size: 'small',
    art: 'driver',
    heading: 'Nothing coming up.',
    action: { label: 'Pick parks', to: '/parks' },
  },
  past: { size: 'inline', heading: 'No past trips yet.' },
};

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
];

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

const TripsHeader = ({
  eyebrow = '\u00A0',
  headingRef,
  onNewTrip,
  canCreate,
}: {
  eyebrow?: string;
  headingRef?: Ref<HTMLHeadingElement>;
  onNewTrip: () => void;
  canCreate: boolean;
}) => (
  <header className={styles.header}>
    <div>
      <p className={styles.eyebrow}>{eyebrow}</p>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className={styles.title}
      >
        My trips
      </h1>
    </div>
    <div className={styles.actions}>
      <button
        type='button'
        className={styles.add}
        aria-label='New trip'
        disabled={!canCreate}
        onClick={onNewTrip}
      >
        <IconPlus />
      </button>
      <AccountSheet />
    </div>
  </header>
);

const TripList = () => {
  const { data, isPending, error, refetch } = useTripList();
  const online = useIsOnline();
  const navigate = useNavigate();
  const createTrip = useCreateTrip();
  const newTrip = () =>
    createTrip.mutate([], {
      onSuccess: (tripId) => navigate(`/trips/${tripId}/edit`),
    });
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

  // The key remounts the heading, so usePageHeading refocuses it once a retry succeeds.
  if (error && !data) {
    return (
      <div
        key='load-error'
        className={styles.screen}
      >
        <TripsHeader
          headingRef={headingRef}
          onNewTrip={newTrip}
          canCreate={online}
        />
        {undoBar}
        <ErrorNotice
          subject='your trips'
          error={error}
          onRetry={() => void refetch()}
          className={styles.errorNotice}
        />
      </div>
    );
  }
  if (isPending)
    return (
      <div className={styles.screen}>
        <TripsHeader
          onNewTrip={newTrip}
          canCreate={online}
        />
        <div className={styles.chipsPlaceholder} />
        <LoadingSkeleton
          variant='trip-card'
          label='Loading your trips'
          focusRef={headingRef}
          className={styles.list}
        />
      </div>
    );

  const shown = tripsFor(data, filter);
  const inProgress = data.filter((trip) =>
    isInProgress(trip.startDate, trip.endDate),
  );
  const listed = shown.filter((trip) => !inProgress.includes(trip));

  return (
    <div className={styles.screen}>
      <TripsHeader
        eyebrow={`${shown.length} ${shown.length === 1 ? 'trip' : 'trips'}`}
        headingRef={headingRef}
        onNewTrip={newTrip}
        canCreate={online}
      />

      {undoBar}
      {inProgress.map((trip) => (
        <TodayCard
          key={trip.tripId}
          summary={trip}
        />
      ))}
      {createTrip.isError && (
        <p
          role='alert'
          className={styles.createError}
        >
          Couldn&apos;t create the trip. Try again.
        </p>
      )}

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
        <EmptyState
          size='full'
          art='driver'
          heading='Your first trip starts with a park.'
          body="Pick a few places and we'll map the drive."
          action={{ label: 'Pick parks', to: '/parks' }}
        />
      )}
      {data.length > 0 && shown.length === 0 && (
        <EmptyState {...NO_TRIPS_STATE[filter]} />
      )}
      <ul className={styles.list}>
        {listed.map((trip, index) => (
          <li key={trip.tripId}>
            <TripCard
              summary={trip}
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
