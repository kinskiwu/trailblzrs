import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import AccountSheet from '../components/AccountSheet';
import CarFields from '../components/CarFields';
import EmptyState from '../components/EmptyState';
import ErrorNotice from '../components/ErrorNotice';
import { IconBack, IconEdit } from '../components/icons';
import LeaveOnField from '../components/LeaveOnField';
import LoadingSkeleton from '../components/LoadingSkeleton';
import RadioGroup from '../components/RadioGroup';
import StartPointPicker from '../components/StartPointPicker';
import TripParkList from '../components/TripParkList';
import TripRouteMap from '../components/TripRouteMap';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useTripEditor, type SaveStatus } from '../hooks/useTripEditor';
import { ADDED_PARKS_STATE_KEY, ADD_TO_TRIP_PARAM } from '../lib/addToTrip';
import { formatDriveTime } from '../lib/formatDriveTime';
import { STALE_TRIP_MESSAGE } from '../lib/staleTrip';
import { toStoredRoute } from '../lib/storedRoute';
import { TRIP_NAME_MAX_LENGTH } from '../lib/tripName';
import { useIsOnline } from '../lib/useIsOnline';
import { usePageHeading } from '../lib/usePageHeading';
import { useDeleteTrip, useTrip } from '../queries/trips';
import type { Trip } from '../types';
import styles from './EditTrip.module.css';

const TRIP_TYPES = [
  { value: 'round', label: 'Round trip' },
  { value: 'one-way', label: 'One-way' },
] as const;

const MIN_DRIVE_HOURS = 1;
const MAX_DRIVE_HOURS = 12;

const STATUS_TEXT: Record<SaveStatus, string> = {
  idle: '',
  saving: 'Saving',
  saved: 'Saved',
  error: "Couldn't save. Your changes are still here.",
  stale: STALE_TRIP_MESSAGE,
};

const toNumber = (event: { target: { valueAsNumber: number } }) =>
  event.target.valueAsNumber;

const countOf = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;

const TripEditor = ({ trip }: { trip: Trip }) => {
  const { tripId } = trip;
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const online = useIsOnline();
  const deleteTrip = useDeleteTrip();
  const headingRef = usePageHeading('Your trip');
  const addedParkIds: string[] =
    (state as Record<string, string[]> | null)?.[ADDED_PARKS_STATE_KEY] ?? [];
  const {
    form,
    edit,
    ready,
    status,
    isPlanning,
    routeProblem,
    lookupFailed,
    liveRoute,
    storedRoute,
    flush,
  } = useTripEditor(trip, addedParkIds);

  const { clearPicks } = useTripDraft();
  const handedOverPicksRef = useRef(addedParkIds.length > 0);
  // The picks leave the draft only once the trip holds them.
  useEffect(() => {
    if (status === 'saved' && handedOverPicksRef.current) {
      handedOverPicksRef.current = false;
      clearPicks();
    }
  }, [status, clearPicks]);

  // The replace stops a reload from adding the parks again.
  useEffect(() => {
    if (addedParkIds.length) navigate(pathname, { replace: true, state: null });
    // eslint-disable-next-line @eslint-react/exhaustive-deps -- runs once, for the parks the page opened with
  }, []);

  const move = (parkId: string, offset: -1 | 1) => {
    const parkIds = [...form.parkIds];
    const index = parkIds.indexOf(parkId);
    [parkIds[index], parkIds[index + offset]] = [
      parkIds[index + offset]!,
      parkIds[index]!,
    ];
    edit({ parkIds });
  };
  const done = async () => {
    if (await flush()) navigate(`/trips/${tripId}`);
  };

  const mapStoredRoute = liveRoute ? toStoredRoute(liveRoute) : storedRoute;
  const totalMiles =
    liveRoute?.days.reduce((sum, day) => sum + day.distanceMiles, 0) ?? 0;
  const totalMinutes =
    liveRoute?.days.reduce((sum, day) => sum + day.driveMinutes, 0) ?? 0;
  const driveFillPercent =
    ((form.maxDriveHours - MIN_DRIVE_HOURS) /
      (MAX_DRIVE_HOURS - MIN_DRIVE_HOURS)) *
    100;
  const statusText = isPlanning ? 'Planning your route' : STATUS_TEXT[status];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link
          to={`/trips/${tripId}`}
          className={styles.back}
          aria-label='Back to trip'
        >
          <IconBack />
        </Link>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className={styles.title}
        >
          Your trip
        </h1>
        <div className={styles.account}>
          <AccountSheet />
        </div>
      </header>
      <p
        role='status'
        className={styles.status}
      >
        {statusText}
        {(status === 'error' || status === 'stale') && !isPlanning && (
          <>
            {' '}
            <button
              type='button'
              className={styles.retry}
              onClick={
                status === 'stale'
                  ? () => window.location.reload()
                  : () => void flush()
              }
            >
              {status === 'stale' ? 'Reload' : 'Try again'}
            </button>
          </>
        )}
      </p>

      <div className={styles.layout}>
        <div className={styles.form}>
          <div className={styles.group}>
            <label className={styles.field}>
              <span className={styles.lead}>
                <IconEdit />
              </span>
              <span className={styles.text}>
                <small>Trip name</small>
                <input
                  type='text'
                  value={form.name}
                  maxLength={TRIP_NAME_MAX_LENGTH}
                  placeholder='Optional'
                  onChange={(event) => edit({ name: event.target.value })}
                />
              </span>
            </label>
          </div>

          <h2 className={styles.label}>
            {form.parkIds.length
              ? countOf(form.parkIds.length, 'park')
              : 'Parks'}
          </h2>
          {form.parkIds.length > 0 && (
            <TripParkList
              parkIds={form.parkIds}
              onMove={move}
              onRemove={(parkId) =>
                edit({ parkIds: form.parkIds.filter((id) => id !== parkId) })
              }
            />
          )}
          {form.parkIds.length === 0 && (
            <EmptyState
              size='inline'
              heading='No parks in this trip yet.'
            />
          )}
          <Link
            to={`/parks?${ADD_TO_TRIP_PARAM}=${tripId}`}
            className={styles.addParks}
          >
            Add parks
          </Link>

          <h2 className={styles.label}>Route</h2>
          {lookupFailed && (
            <p
              role='alert'
              className={styles.error}
            >
              Couldn&apos;t load this trip&apos;s start or end. Pick it again.
            </p>
          )}
          <div className={styles.group}>
            <StartPointPicker
              key={ready ? 'ready' : 'loading-start'}
              label='Start'
              value={form.start}
              onChange={(place) => edit({ start: place })}
              allowLocation
            />
            {!form.roundTrip && (
              <StartPointPicker
                key={ready ? 'ready' : 'loading-end'}
                label='End'
                value={form.end}
                onChange={(place) => edit({ end: place })}
              />
            )}
            <div className={styles.date}>
              <LeaveOnField
                value={form.leaveOn}
                onChange={(leaveOn) => edit({ leaveOn })}
              />
            </div>
          </div>

          <RadioGroup
            className={styles.segmented}
            label='Trip type'
            options={TRIP_TYPES}
            value={form.roundTrip ? 'round' : 'one-way'}
            onChange={(type) => edit({ roundTrip: type === 'round' })}
          />

          <div className={styles.card}>
            <div className={styles.row}>
              <label htmlFor='max-drive-hours'>Max driving per day</label>
              <output htmlFor='max-drive-hours'>{form.maxDriveHours} h</output>
            </div>
            <input
              id='max-drive-hours'
              className={styles.slider}
              type='range'
              value={form.maxDriveHours}
              min={MIN_DRIVE_HOURS}
              max={MAX_DRIVE_HOURS}
              step={1}
              style={{ '--fill': `${driveFillPercent}%` } as CSSProperties}
              onChange={(event) => edit({ maxDriveHours: toNumber(event) })}
            />
          </div>

          <h2 className={styles.label}>Car and gas</h2>
          <CarFields
            vehicle={form.vehicle}
            miles={totalMiles}
            feesAndTolls={form.feesAndTolls}
            onChange={(vehicle) => edit({ vehicle })}
            onFeesChange={(feesAndTolls) => edit({ feesAndTolls })}
          />

          <button
            type='button'
            className={styles.delete}
            disabled={!online || deleteTrip.isPending}
            onClick={() =>
              deleteTrip.mutate(tripId, {
                onSuccess: () =>
                  navigate('/trips', {
                    state: { deletedTrip: { tripId, name: trip.name } },
                  }),
              })
            }
          >
            Delete trip
          </button>
          {deleteTrip.isError && (
            <p
              role='alert'
              className={styles.error}
            >
              Couldn&apos;t delete. Try again.
            </p>
          )}
        </div>

        <section
          className={styles.results}
          aria-label='Route'
        >
          {routeProblem && (
            <p
              role='alert'
              className={styles.error}
            >
              {routeProblem}
            </p>
          )}
          {liveRoute && (
            <p className={styles.total}>
              {`${countOf(liveRoute.days.length, 'day')} · ${Math.round(totalMiles)} mi · ${formatDriveTime(totalMinutes)} driving`}
            </p>
          )}
          {mapStoredRoute && (
            <TripRouteMap
              storedRoute={mapStoredRoute}
              route={liveRoute}
            />
          )}
        </section>
      </div>

      <div
        className={styles.dock}
        data-hide-while-typing
      >
        <button
          type='button'
          className={styles.cta}
          disabled={!ready || isPlanning}
          onClick={() => void done()}
        >
          Done
        </button>
      </div>
    </div>
  );
};

const EditTrip = ({ tripId }: { tripId: string }) => {
  const { data, isFetching, error, refetch } = useTrip(tripId);
  const headingRef = usePageHeading('Your trip');
  // A trip saved from this page is only marked stale, so the first version shown is the fresh one.
  const [opened, setOpened] = useState(false);
  if (!opened && data && !isFetching) setOpened(true);

  if (error && !data)
    return (
      <div className={styles.notice}>
        <ErrorNotice
          subject='this trip'
          error={error}
          onRetry={() => void refetch()}
          retryDisabled={isFetching}
        >
          <Link to='/trips'>Back to Trips</Link>
        </ErrorNotice>
      </div>
    );
  if (!opened || !data)
    return (
      <div className={styles.notice}>
        <LoadingSkeleton
          variant='itinerary'
          label='Loading your trip'
          focusRef={headingRef}
        />
      </div>
    );
  if (!data.isOwner)
    return (
      <div className={styles.notice}>
        <EmptyState
          size='compact'
          headingLevel='h1'
          headingRef={headingRef}
          heading="You can't edit this trip."
          action={{ label: 'Open the trip', to: `/trips/${tripId}` }}
        />
      </div>
    );
  return <TripEditor trip={data} />;
};

export default EditTrip;
