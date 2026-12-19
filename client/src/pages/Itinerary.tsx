import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import AccountSheet from '../components/AccountSheet';
import ErrorNotice from '../components/ErrorNotice';
import ExportMenu from '../components/ExportMenu';
import EmptyState from '../components/EmptyState';
import InThePark from '../components/InThePark';
import LoadingSkeleton from '../components/LoadingSkeleton';
import OfflineNotice from '../components/OfflineNotice';
import { GlassPill } from '../components/PhotoCard';
import Sheet from '../components/Sheet';
import ItineraryTimeline from '../components/ItineraryTimeline';
import TripStopList from '../components/TripStopList';
import TripRouteMap from '../components/TripRouteMap';
import { IconBack, IconEdit } from '../components/icons';
import { useExploreView } from '../hooks/useExploreView';
import { visitOrder } from '../lib/visitOrder';
import { toExportStops } from '../lib/exportTrip';
import { formatDriveTime } from '../lib/formatDriveTime';
import { evictOfflineTrip } from '../lib/evictOfflineTrip';
import { datedDays } from '../lib/datedDays';
import { httpStatusOf } from '../lib/httpStatusOf';
import { mergeSearchParams } from '../lib/mergeSearchParams';
import {
  CARD_IMAGE_WIDTH,
  COVER_IMAGE_WIDTHS,
  TRIP_CARD_IMAGE_WIDTHS,
  npsImageSrcSet,
  npsImageUrl,
} from '../lib/npsImage';
import { isStoredRoute } from '../lib/storedRoute';
import { formatWeekday, tripTitle } from '../lib/tripLabel';
import { dayToOpen, tripDayDates } from '../lib/tripDays';
import { tripTotals } from '../lib/tripTotals';
import { useIsOnline } from '../lib/useIsOnline';
import { usePageHeading } from '../lib/usePageHeading';
import { useParksByIds } from '../queries/parks';
import { useRestoreTrip, useTrip, useTripRoute } from '../queries/trips';
import type { TripDay } from '../types';
import styles from './Itinerary.module.css';

// The cover is at most 1200 px wide (`.screen`).
const COVER_SIZES = '(min-width: 1200px) 1200px, 100vw';

const uniqueParkIds = (tripDetails: TripDay[]) => [
  ...new Set(
    tripDetails.flatMap((day) => day.parkDetails.map((park) => park.parkId)),
  ),
];

// Largest first: a 2x phone cached the 720w card photo, a 1x screen the 480w one.
const FALLBACK_WIDTHS = [...TRIP_CARD_IMAGE_WIDTHS].reverse();

// Offline, a width this viewport never fetched misses the cache; a trip card width may be cached, and `src` serves only once `srcset` is gone.
const CoverPhoto = ({ image, name }: { image: string; name?: string }) => {
  const [failures, setFailures] = useState(0);
  const fallbackWidth =
    FALLBACK_WIDTHS[failures - 1] ?? FALLBACK_WIDTHS.at(-1)!;
  return (
    <img
      className={styles.coverImage}
      src={npsImageUrl(
        image,
        failures === 0 ? CARD_IMAGE_WIDTH : fallbackWidth,
      )}
      srcSet={
        failures > 0 ? undefined : npsImageSrcSet(image, COVER_IMAGE_WIDTHS)
      }
      sizes={COVER_SIZES}
      alt={name ?? ''}
      onError={() => setFailures((count) => count + 1)}
    />
  );
};

const NOT_FOUND = 404;
const GONE = 410;

const isRestorable = (error: unknown): boolean =>
  (error as { response?: { data?: { details?: unknown } } }).response?.data
    ?.details === 'restorable';

const WHOLE_TRIP = 'all';
const TODAY = 'today';

const BackToTrips = () => (
  <Link
    to='/trips'
    className={styles.backToTrips}
  >
    <IconBack />
    Back to Trips
  </Link>
);

const Itinerary = ({ tripId }: { tripId: string }) => {
  const online = useIsOnline();
  const restoreTrip = useRestoreTrip();
  const [params, setParams] = useSearchParams();
  const { parkId: openParkId, openPark, closePark } = useExploreView();
  const contentRef = useRef<HTMLDivElement>(null);
  const pillToFocusRef = useRef<string | undefined>(undefined);

  const { data, isPending, isFetching, error, refetch } = useTrip(tripId);
  const tripDetails = data?.tripDetails ?? [];
  const storedRoute = isStoredRoute(data?.route) ? data.route : undefined;
  const { data: liveRoute, isPending: routePending } = useTripRoute(
    tripId,
    storedRoute !== undefined,
  );
  const parkIds = data?.route
    ? visitOrder(data.route)
    : uniqueParkIds(tripDetails);
  const {
    data: tripParks = [],
    isLoading: loadingParks,
    isError: parksFailed,
  } = useParksByIds(parkIds);
  const days = datedDays(tripDetails);
  const dates = days.map((day) => day.date).sort();
  const title = dates.length
    ? tripTitle({
        name: data?.name,
        startDate: dates[0],
        endDate: dates[dates.length - 1],
      })
    : 'Your itinerary';
  const headingRef = usePageHeading(title);
  const status = httpStatusOf(error);
  const gone = status === NOT_FOUND || status === GONE;

  // A device that missed the delete must stop serving its offline copy.
  useEffect(() => {
    if (gone) void evictOfflineTrip(tripId);
  }, [gone, tripId]);

  if (gone) {
    if (status === NOT_FOUND) {
      return (
        <div className={styles.notice}>
          <EmptyState
            size='compact'
            art='lost'
            headingLevel='h1'
            headingRef={headingRef}
            heading="We can't find this trip."
            body="It may have been deleted, or it isn't shared with you."
            action={{ label: 'Go to My trips', to: '/trips' }}
          />
        </div>
      );
    }
    const restorable = isRestorable(error);
    return (
      <div className={styles.notice}>
        <EmptyState
          size='compact'
          headingLevel='h1'
          headingRef={headingRef}
          heading='This trip was deleted.'
          body={restorable ? 'Restore it to get it back.' : undefined}
          action={
            restorable
              ? {
                  label: 'Restore',
                  disabled: !online || restoreTrip.isPending,
                  onClick: () => restoreTrip.mutate(tripId),
                }
              : undefined
          }
        />
        {restoreTrip.isError && (
          <p
            role='alert'
            className={styles.restoreFailed}
          >
            Couldn&apos;t restore. Try again.
          </p>
        )}
        <BackToTrips />
      </div>
    );
  }
  if (error && !data) {
    return (
      <div className={styles.notice}>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className={styles.errorTitle}
        >
          {title}
        </h1>
        <ErrorNotice
          subject='this trip'
          error={error}
          onRetry={() => void refetch()}
          retryDisabled={isFetching}
        >
          <BackToTrips />
        </ErrorNotice>
      </div>
    );
  }
  if (isPending)
    return (
      <div className={styles.notice}>
        <LoadingSkeleton
          variant='itinerary'
          label='Loading your trip'
          focusRef={headingRef}
        />
        <BackToTrips />
      </div>
    );

  // eslint-disable-next-line @eslint-react/purity -- today follows the clock past midnight
  const today = new Date().toLocaleDateString('en-CA');
  const parks = new Map(tripParks.map((park) => [park.parkId, park]));
  const parkCount = uniqueParkIds(tripDetails).length;
  const totals = liveRoute?.days.length
    ? tripTotals(liveRoute, data?.vehicle, data?.feesAndTolls)
    : undefined;

  const dayDates = tripDayDates(days, liveRoute);
  const dayParam = params.get('day');
  const pickedIndex = Number(dayParam) - 1;
  const picked = dayDates[pickedIndex] !== undefined;
  const whole = dayDates.length > 0 && !picked && dayParam !== TODAY;
  const dayIndex = picked ? pickedIndex : dayToOpen(dayDates, today);
  const mapShown = storedRoute !== undefined;
  const lastDayIndex = dayDates.length - 1;
  const lastParkBefore = days
    .slice(0, dayIndex)
    .flatMap((day) => day.parkDetails)
    .at(-1);
  const coverPark = parks.get(
    (days[dayIndex]?.parkDetails[0] ?? lastParkBefore)?.parkId ?? parkIds[0]!,
  );

  const showDay = (day: string, scroll = true) => {
    setParams((previous) => mergeSearchParams(previous, { day }), {
      replace: true,
    });
    if (scroll) contentRef.current?.scrollIntoView({ block: 'start' });
  };
  const showDayIndex = (index: number) => showDay(String(index + 1));

  const openParkDetails = tripDetails
    .flatMap((day) => day.parkDetails)
    .find((park) => park.parkId === openParkId);
  const undatedParks = tripDetails
    .filter((day) => day.date === undefined)
    .flatMap((day) => day.parkDetails);

  const editLink = (
    <Link
      to={`/trips/${tripId}/edit`}
      className={styles.edit}
    >
      <IconEdit />
      Edit
    </Link>
  );

  const focusWhenMounted = (pill: string) => (button: HTMLElement | null) => {
    if (button && pillToFocusRef.current === pill) {
      pillToFocusRef.current = undefined;
      button.focus({ preventScroll: true });
    }
  };

  const dayPills = (className: string, scroll: boolean) =>
    dayDates.length > 0 && (
      <div
        role='group'
        aria-label='Days'
        className={className}
      >
        <button
          type='button'
          className={styles.dayChip}
          aria-pressed={whole}
          ref={focusWhenMounted(WHOLE_TRIP)}
          onClick={() => {
            pillToFocusRef.current = WHOLE_TRIP;
            showDay(WHOLE_TRIP, scroll);
          }}
        >
          Whole trip
        </button>
        {dayDates.map((date, index) => (
          <button
            key={date}
            type='button'
            className={styles.dayPill}
            aria-pressed={!whole && index === dayIndex}
            ref={focusWhenMounted(date)}
            onClick={() => {
              pillToFocusRef.current = date;
              showDay(String(index + 1), scroll);
            }}
          >
            {formatWeekday(date)} <b>{Number(date.slice(8, 10))}</b>
          </button>
        ))}
      </div>
    );

  const subtitle = `${parkCount} ${parkCount === 1 ? 'park' : 'parks'}${liveRoute ? ` · from ${liveRoute.start.label}` : ''}`;
  const actionBar = (
    <div className={styles.bar}>
      <Link
        to='/trips'
        className={styles.coverAction}
        aria-label='Back to My trips'
      >
        <GlassPill>
          <IconBack />
        </GlassPill>
      </Link>
      <div className={styles.barActions}>
        {days.length > 0 && (
          <ExportMenu
            tripId={tripId}
            name={data?.name}
            trip={days}
            route={liveRoute}
            stops={
              loadingParks || parksFailed
                ? []
                : toExportStops(parkIds, tripParks)
            }
          />
        )}
        <AccountSheet />
      </div>
    </div>
  );

  return (
    <div
      className={
        whole
          ? `${styles.screen} ${mapShown ? styles.overviewWithMap : styles.overviewNoMap}`
          : styles.screen
      }
    >
      {whole ? (
        <div className={styles.overviewTop}>{actionBar}</div>
      ) : (
        <header className={styles.cover}>
          {coverPark?.image && (
            <CoverPhoto
              key={coverPark.image}
              image={coverPark.image}
              name={coverPark.name}
            />
          )}
          {actionBar}
          <div className={styles.title}>
            <h1
              ref={headingRef}
              tabIndex={-1}
            >
              {title}
            </h1>
            <p>{subtitle}</p>
          </div>
          {dayPills(`${styles.days} ${styles.coverDays}`, false)}
        </header>
      )}
      {whole && storedRoute && (
        <TripRouteMap
          storedRoute={storedRoute}
          route={liveRoute}
          routeLoading={routePending}
          className={styles.overviewMap}
        />
      )}

      <div
        ref={contentRef}
        className={styles.sheet}
      >
        {whole && (
          <div className={styles.overviewTitle}>
            <h1
              ref={headingRef}
              tabIndex={-1}
            >
              {title}
            </h1>
            <p>{subtitle}</p>
          </div>
        )}
        {!online && <OfflineNotice className={styles.offlineNote} />}
        {whole && dayPills(styles.days, true)}
        {days.length === 0 && (
          <p className={styles.note}>
            {parkCount
              ? 'This trip has no dates yet. Edit it to set "Leave on".'
              : 'This trip has no parks yet.'}
          </p>
        )}
        {days.length === 0 && undatedParks.length > 0 && (
          <ul className={styles.undatedParks}>
            {undatedParks.map((park) => (
              <li key={park.parkId}>
                <h2>{park.parkName}</h2>
                <button
                  type='button'
                  className={styles.parkInfo}
                  onClick={() => openPark(park.parkId)}
                >
                  In the park and camping
                </button>
              </li>
            ))}
          </ul>
        )}
        {whole && (
          <>
            {totals && (
              <div
                role='group'
                aria-label='Trip totals'
                className={styles.stats}
              >
                <div>
                  <b>{Math.round(totals.miles).toLocaleString('en-US')}</b>
                  <small>miles</small>
                </div>
                <div>
                  <b>{formatDriveTime(totals.driveMinutes)}</b>
                  <small>driving</small>
                </div>
                {totals.tripCost != null ? (
                  <div>
                    <b>{`$${totals.tripCost}`}</b>
                    <small>trip cost</small>
                  </div>
                ) : (
                  totals.fuelCost != null && (
                    <div>
                      <b>{`$${Math.round(totals.fuelCost)}`}</b>
                      <small>fuel</small>
                    </div>
                  )
                )}
              </div>
            )}
            <TripStopList
              days={days}
              route={liveRoute}
              parks={parks}
              parkIds={parkIds}
              lastDate={dayDates[lastDayIndex]!}
              onOpenDay={showDayIndex}
            />
          </>
        )}
        {!whole && days.length > 0 && (
          <>
            <ItineraryTimeline
              tripDetails={days}
              route={liveRoute}
              parks={parks}
              today={today}
              dayIndex={dayIndex}
              onOpenPark={openPark}
            />
            <div className={styles.stepper}>
              <button
                type='button'
                disabled={dayIndex === 0}
                onClick={() => showDayIndex(dayIndex - 1)}
              >
                Previous day
              </button>
              <button
                type='button'
                disabled={dayIndex === lastDayIndex}
                onClick={() => showDayIndex(dayIndex + 1)}
              >
                Next day
              </button>
            </div>
          </>
        )}
      </div>

      {data?.isOwner && (
        <div className={styles.dock}>
          <section
            className={styles.tray}
            aria-label='Trip actions'
          >
            {editLink}
          </section>
        </div>
      )}

      {openParkDetails && (
        <Sheet
          title={openParkDetails.parkName}
          onClose={closePark}
          historyEntry={false}
        >
          <InThePark
            parkId={openParkDetails.parkId}
            npsLink={openParkDetails.npsLink}
          />
        </Sheet>
      )}
    </div>
  );
};

export default Itinerary;
