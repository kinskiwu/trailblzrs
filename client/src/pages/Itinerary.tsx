import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import AccountSheet from '../components/AccountSheet';
import ErrorNotice from '../components/ErrorNotice';
import ExportMenu, { ShareNotice } from '../components/ExportMenu';
import EmptyState from '../components/EmptyState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import OfflineNotice from '../components/OfflineNotice';
import { GlassPill } from '../components/PhotoCard';
import ItineraryTimeline from '../components/ItineraryTimeline';
import TripRouteMap from '../components/TripRouteMap';
import { IconBack, IconEdit, IconShare } from '../components/icons';
import { visitOrder } from '../lib/visitOrder';
import { useTripDraft } from '../contexts/TripDraftContext';
import { toExportStops } from '../lib/exportTrip';
import { formatDriveTime } from '../lib/formatDriveTime';
import { evictOfflineTrip } from '../lib/evictOfflineTrip';
import { httpStatusOf } from '../lib/httpStatusOf';
import {
  CARD_IMAGE_WIDTH,
  COVER_IMAGE_WIDTHS,
  TRIP_CARD_IMAGE_WIDTHS,
  npsImageSrcSet,
  npsImageUrl,
} from '../lib/npsImage';
import { STALE_TRIP_MESSAGE } from '../lib/staleTrip';
import { saveNoticeOf, type SaveNotice } from '../lib/saveNotice';
import { shareTrip, type ShareResult } from '../lib/shareTrip';
import { isStoredRoute } from '../lib/storedRoute';
import { dayAnchor, formatWeekday, tripTitle } from '../lib/tripLabel';
import { TRIP_NAME_MAX_LENGTH } from '../lib/tripName';
import { tripTotals } from '../lib/tripTotals';
import { useIsOnline } from '../lib/useIsOnline';
import { usePageHeading } from '../lib/usePageHeading';
import { useParksByIds } from '../queries/parks';
import Sheet from '../components/Sheet';
import sheetStyles from '../components/Sheet.module.css';
import {
  useDeleteTrip,
  useRenameTrip,
  useRestoreTrip,
  useTrip,
  useTripRoute,
} from '../queries/trips';
import type { Trip, TripDay } from '../types';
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

const BackToTrips = () => (
  <Link
    to='/trips'
    className={styles.backToTrips}
  >
    <IconBack />
    Back to Trips
  </Link>
);

interface Renamed {
  previous: string;
  name: string;
  revision: number;
}

const RenameForm = ({
  tripId,
  name,
  revision,
  online,
  onRenamed,
}: {
  tripId: string;
  name: string;
  revision: number;
  online: boolean;
  onRenamed: (renamed: Renamed) => void;
}) => {
  const rename = useRenameTrip(tripId);
  const [typed, setTyped] = useState(name);
  const trimmed = typed.trim();
  return (
    <form
      className={styles.renameForm}
      onSubmit={(event) => {
        event.preventDefault();
        rename.mutate(
          { name: trimmed, revision },
          {
            onSuccess: ({ revision: next }) =>
              onRenamed({ previous: name, name: trimmed, revision: next }),
          },
        );
      }}
    >
      <label>
        Name
        <input
          type='text'
          value={typed}
          maxLength={TRIP_NAME_MAX_LENGTH}
          placeholder='Optional'
          onChange={(event) => setTyped(event.target.value)}
        />
      </label>
      <button
        type='submit'
        className={styles.editRow}
        disabled={!online || rename.isPending || trimmed === name}
      >
        Save name
      </button>
      {rename.isError && (
        <p
          role='alert'
          className={styles.sheetError}
        >
          {httpStatusOf(rename.error) === 412
            ? STALE_TRIP_MESSAGE
            : "Couldn't save the name. Try again."}
        </p>
      )}
    </form>
  );
};

const Itinerary = ({ tripId }: { tripId: string }) => {
  const navigate = useNavigate();
  const { startEditing, parkSelections, draftLossTo } = useTripDraft();
  const online = useIsOnline();
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [replacePromptOpen, setReplacePromptOpen] = useState(false);
  const deleteTrip = useDeleteTrip();
  const restoreTrip = useRestoreTrip();
  const undoRename = useRenameTrip(tripId);
  const [renamed, setRenamed] = useState<Renamed>();
  const [activeDay, setActiveDay] = useState<string>();
  const [shareResult, setShareResult] = useState<ShareResult>();

  const { data, isPending, isFetching, error, refetch } = useTrip(tripId);
  const loaded = data !== undefined;
  const { pathname, state } = useLocation();
  const arrivedNotice = saveNoticeOf(state);
  const [saveNotice, setSaveNotice] = useState<SaveNotice>();

  // The replace stops a reload from repeating the notice.
  useEffect(() => {
    if (!loaded || !arrivedNotice) return;
    // eslint-disable-next-line @eslint-react/set-state-in-effect -- a live region announces text added after it mounts
    setSaveNotice(arrivedNotice);
    navigate(pathname, { replace: true, state: null });
  }, [loaded, arrivedNotice, navigate, pathname]);

  const tripDetails = data?.tripDetails ?? [];
  const storedRoute = isStoredRoute(data?.route) ? data.route : undefined;
  const { data: liveRoute } = useTripRoute(tripId, storedRoute !== undefined);
  const lostToEdit = data ? draftLossTo(data) : null;
  const editParks = (trip: Trip) => {
    startEditing(trip, liveRoute);
    navigate('/parks');
  };
  const parkIds = data?.route
    ? visitOrder(data.route)
    : uniqueParkIds(tripDetails);
  const {
    data: tripParks = [],
    isLoading: loadingParks,
    isError: parksFailed,
  } = useParksByIds(parkIds);
  const dates = tripDetails.map((day) => day.date).sort();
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
  const coverPark = parks.get(parkIds[0]);
  const parkCount = uniqueParkIds(tripDetails).length;
  const totals = liveRoute?.days.length
    ? tripTotals(liveRoute, data?.vehicle)
    : undefined;

  const pickDay = (date: string) => {
    const next = activeDay === date ? undefined : date;
    setActiveDay(next);
    if (next) {
      document
        .getElementById(dayAnchor(next))
        ?.scrollIntoView({ block: 'start' });
    }
  };

  return (
    <div className={styles.screen}>
      <header className={styles.cover}>
        {coverPark?.image && (
          <CoverPhoto
            key={coverPark.image}
            image={coverPark.image}
            name={coverPark.name}
          />
        )}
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
            <button
              type='button'
              className={styles.coverAction}
              aria-label='Share trip link'
              onClick={async () => {
                setShareResult(undefined);
                setShareResult(await shareTrip(tripId, title));
              }}
            >
              <GlassPill>
                <IconShare />
              </GlassPill>
            </button>
            <AccountSheet />
          </div>
        </div>
        <div className={styles.title}>
          <h1
            ref={headingRef}
            tabIndex={-1}
          >
            {title}
          </h1>
          <p>
            {`${parkCount} ${parkCount === 1 ? 'park' : 'parks'}`}
            {liveRoute && ` · from ${liveRoute.start.label}`}
          </p>
        </div>
      </header>

      <div className={styles.sheet}>
        <div role='status'>
          {saveNotice && <p className={styles.note}>{saveNotice}</p>}
          {renamed && (
            <p className={styles.note}>
              <span>
                {renamed.name
                  ? `Renamed to "${renamed.name}".`
                  : 'Name cleared.'}
                {undoRename.isError &&
                  (httpStatusOf(undoRename.error) === 412
                    ? ` ${STALE_TRIP_MESSAGE}`
                    : " Couldn't undo. Try again.")}
              </span>
              {!(
                undoRename.isError && httpStatusOf(undoRename.error) === 412
              ) && (
                <button
                  type='button'
                  className={styles.undo}
                  disabled={!online || undoRename.isPending}
                  onClick={() =>
                    undoRename.mutate(
                      { name: renamed.previous, revision: renamed.revision },
                      { onSuccess: () => setRenamed(undefined) },
                    )
                  }
                >
                  Undo
                </button>
              )}
            </p>
          )}
        </div>
        {!online && <OfflineNotice className={styles.offlineNote} />}
        <ShareNotice result={shareResult} />
        <div>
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
              {totals.fuelCost != null && (
                <div>
                  <b>{`$${Math.round(totals.fuelCost)}`}</b>
                  <small>fuel</small>
                </div>
              )}
            </div>
          )}
          {storedRoute && (
            <TripRouteMap
              storedRoute={storedRoute}
              route={liveRoute}
              activeDay={activeDay}
            />
          )}
          {tripDetails.length > 1 && (
            <div
              role='group'
              aria-label='Days'
              className={styles.days}
            >
              {tripDetails.map(({ date }) => (
                <button
                  key={date}
                  type='button'
                  className={styles.dayPill}
                  aria-pressed={activeDay === date}
                  onClick={() => pickDay(date)}
                >
                  {formatWeekday(date)} <b>{Number(date.slice(8, 10))}</b>
                </button>
              ))}
            </div>
          )}
        </div>
        <ItineraryTimeline
          tripDetails={tripDetails}
          route={liveRoute}
          parks={parks}
          today={today}
        />
      </div>

      <div className={styles.dock}>
        <section
          className={styles.tray}
          aria-label='Trip actions'
        >
          {tripDetails.length > 0 && (
            <ExportMenu
              tripId={tripId}
              name={data?.name}
              trip={tripDetails}
              route={liveRoute}
              stops={
                loadingParks || parksFailed
                  ? []
                  : toExportStops(parkIds, tripParks)
              }
              leading={
                data?.isOwner && (
                  <button
                    type='button'
                    className={styles.edit}
                    onClick={() => setEditSheetOpen(true)}
                  >
                    <IconEdit />
                    Edit
                  </button>
                )
              }
            />
          )}
        </section>
      </div>
      {replacePromptOpen && data && (
        <Sheet
          title={
            lostToEdit === 'picks'
              ? `Replace your ${parkSelections.length} ${parkSelections.length === 1 ? 'pick' : 'picks'}?`
              : 'Replace your unsaved changes?'
          }
          closeLabel='Cancel'
          onClose={() => setReplacePromptOpen(false)}
          action={
            <button
              type='button'
              className={sheetStyles.primaryAction}
              onClick={() => editParks(data)}
            >
              Replace
            </button>
          }
        >
          <p className={styles.replaceText}>
            Editing {title} replaces{' '}
            {lostToEdit === 'picks'
              ? 'the parks you picked on Explore.'
              : 'your unsaved changes.'}
          </p>
        </Sheet>
      )}
      {editSheetOpen && data && (
        <Sheet
          title='Edit trip'
          onClose={() => {
            if (!deleteTrip.isPending) deleteTrip.reset();
            setEditSheetOpen(false);
          }}
        >
          <RenameForm
            tripId={tripId}
            name={data.name ?? ''}
            revision={data.revision}
            online={online}
            onRenamed={(result) => {
              undoRename.reset();
              setRenamed(result);
              setEditSheetOpen(false);
            }}
          />
          <div className={styles.editRows}>
            <button
              type='button'
              className={styles.editRow}
              onClick={() => {
                if (!lostToEdit) return editParks(data);
                setEditSheetOpen(false);
                setReplacePromptOpen(true);
              }}
            >
              Parks and dates
            </button>
            <button
              type='button'
              className={`${styles.editRow} ${styles.deleteRow}`}
              disabled={!online || deleteTrip.isPending}
              onClick={() =>
                deleteTrip.mutate(tripId, {
                  onSuccess: () =>
                    navigate('/trips', {
                      state: { deletedTrip: { tripId, name: data.name } },
                    }),
                })
              }
            >
              Delete trip
            </button>
          </div>
          {deleteTrip.isError && (
            <p
              role='alert'
              className={styles.sheetError}
            >
              Couldn&apos;t delete. Try again.
            </p>
          )}
        </Sheet>
      )}
    </div>
  );
};

export default Itinerary;
