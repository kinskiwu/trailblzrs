import { useEffect, useState, type Ref } from 'react';
import { Link, useNavigate } from 'react-router';
import FilterChipRow from '../components/FilterChipRow';
import { IconBag } from '../components/icons';
import ParksList from '../components/ParksList';
import ParksMapView from '../components/ParksMapView';
import ParksSearch from '../components/ParksSearch';
import AccountSheet from '../components/AccountSheet';
import ParksViewToggle from '../components/ParksViewToggle';
import TripTray from '../components/TripTray';
import VisitDateSheet from '../components/VisitDateSheet';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useExploreView, type ParksView } from '../hooks/useExploreView';
import { useParksFilters } from '../hooks/useParksFilters';
import { firstName } from '../lib/firstName';
import type { SaveNotice } from '../lib/saveNotice';
import { usePageHeading } from '../lib/usePageHeading';
import { useSession } from '../queries/auth';
import { useParksByIds } from '../queries/parks';
import { httpStatusOf } from '../lib/httpStatusOf';
import { STALE_TRIP_MESSAGE } from '../lib/staleTrip';
import { useIsOnline } from '../lib/useIsOnline';
import { useDeleteTrip, useSaveTrip } from '../queries/trips';
import styles from './Explore.module.css';

const CREATE_ERROR = "Couldn't create the trip.";
const EDIT_ERROR = "Couldn't save your trip. Try again.";

const PAGE_TITLES: Record<ParksView, string> = {
  list: 'Explore parks',
  map: 'Park map',
};

const Greeting = ({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) => {
  const { data: user } = useSession();
  const name = firstName(user?.name ?? '');

  return (
    <h1
      ref={headingRef}
      tabIndex={-1}
      className={styles.title}
    >
      {name ? `Where to, ${name}?` : 'Where to?'}
    </h1>
  );
};

const Explore = () => {
  const { view } = useExploreView();
  const {
    parkSelections,
    addParkSelection,
    visitDate,
    clearParkSelections,
    routeForSave,
    vehicle,
    editingTripId,
    name: tripName,
    stopEditing,
  } = useTripDraft();
  const online = useIsOnline();
  const deleteTrip = useDeleteTrip();
  const { reset: resetDeleteTrip, isError: deleteFailed } = deleteTrip;
  // Only a failed delete resets; resetting a running one detaches its onSuccess.
  useEffect(() => {
    if (deleteFailed && (parkSelections.length > 0 || !editingTripId))
      resetDeleteTrip();
  }, [deleteFailed, parkSelections.length, editingTripId, resetDeleteTrip]);
  const { mutateAsync: saveTrip, isPending: isSavingTrip } = useSaveTrip();
  const { data: pickedParks = [] } = useParksByIds(
    parkSelections.map(({ parkId }) => parkId),
  );
  const [tripError, setTripError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dateSheetOpen, setDateSheetOpen] = useState(false);
  const [pendingParkId, setPendingParkId] = useState<string | null>(null);
  const { saved } = useParksFilters();
  const navigate = useNavigate();
  const headingRef = usePageHeading(PAGE_TITLES[view]);

  const handleSaveTrip = async () => {
    setTripError(null);
    try {
      const tripId = await saveTrip({
        parkSelections,
        ...(routeForSave && { route: routeForSave }),
        ...(routeForSave && vehicle && { vehicle }),
      });
      const saveNotice: SaveNotice = editingTripId
        ? 'Changes saved'
        : 'Trip saved';
      stopEditing();
      clearParkSelections();
      navigate(`/trips/${tripId}`, { state: { saveNotice } });
    } catch (err) {
      setTripError(
        httpStatusOf(err) === 412
          ? STALE_TRIP_MESSAGE
          : editingTripId
            ? EDIT_ERROR
            : CREATE_ERROR,
      );
      console.error('Error saving trip:', (err as Error).message);
    }
  };

  const askForVisitDate = (parkId: string | null) => {
    setPendingParkId(parkId);
    setDateSheetOpen(true);
  };
  const closeDateSheet = () => {
    setPendingParkId(null);
    setDateSheetOpen(false);
  };
  const addPendingPark = () => {
    if (pendingParkId && visitDate) addParkSelection(pendingParkId, visitDate);
    closeDateSheet();
  };

  const search = (
    <ParksSearch
      filtersOpen={filtersOpen}
      onFiltersOpenChange={setFiltersOpen}
    />
  );

  const banners = (
    <>
      {editingTripId && (
        <div
          className={styles.banner}
          role='status'
        >
          <span>Editing a saved trip</span>
          <button
            type='button'
            onClick={() => {
              stopEditing();
              clearParkSelections();
              setTripError(null);
            }}
          >
            Cancel editing
          </button>
        </div>
      )}
      {tripError && (
        <div
          className={`${styles.banner} ${styles.error}`}
          role='alert'
        >
          <span>{tripError}</span>
          <button
            type='button'
            onClick={handleSaveTrip}
          >
            Try again
          </button>
        </div>
      )}
    </>
  );

  const tray = (
    <>
      <TripTray
        selected={parkSelections}
        visitDate={visitDate}
        onChangeDate={() => askForVisitDate(null)}
        parks={pickedParks}
        onPlan={() => navigate('/plan')}
        onSave={handleSaveTrip}
        saveLabel={
          isSavingTrip
            ? 'Packing the van'
            : editingTripId
              ? 'Save changes'
              : 'Create trip'
        }
        isSaving={isSavingTrip}
        deleteTrip={
          editingTripId
            ? {
                onDelete: () =>
                  deleteTrip.mutate(editingTripId, {
                    onSuccess: () =>
                      navigate('/trips', {
                        state: {
                          deletedTrip: {
                            tripId: editingTripId,
                            name: tripName,
                          },
                        },
                      }),
                  }),
                disabled: !online || deleteTrip.isPending,
                failed: deleteFailed,
              }
            : undefined
        }
      />
      {dateSheetOpen && (
        <VisitDateSheet
          onDone={addPendingPark}
          onCancel={closeDateSheet}
        />
      )}
    </>
  );

  const trayClass =
    parkSelections.length || editingTripId
      ? styles.withTray
      : visitDate
        ? styles.withDate
        : '';

  if (view === 'map')
    return (
      <div className={`${styles.mapScreen} ${trayClass}`}>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className={styles.visuallyHidden}
        >
          {PAGE_TITLES.map}
        </h1>
        <ParksMapView onNeedVisitDate={askForVisitDate} />
        <div className={styles.overlay}>
          <div className={styles.searchRow}>
            {search}
            <AccountSheet />
          </div>
          <ParksViewToggle />
          {banners}
        </div>
        {tray}
      </div>
    );

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <img
            className={`${styles.logo} ${styles.logoLight}`}
            src='/icons/logo-light-96.png'
            width={48}
            height={48}
            alt='Trailblzrs'
          />
          <img
            className={`${styles.logo} ${styles.logoDark}`}
            src='/icons/logo-dark-96.png'
            width={48}
            height={48}
            alt=''
          />
          <Greeting headingRef={headingRef} />
        </div>
        <nav
          className={styles.shortcuts}
          aria-label='Shortcuts'
        >
          <Link
            to='/trips'
            className={styles.shortcut}
            aria-label='My trips'
          >
            <IconBag />
          </Link>
          <AccountSheet />
        </nav>
      </header>
      {!saved && search}
      <ParksViewToggle />
      <FilterChipRow />
      {banners}
      <ParksList onNeedVisitDate={askForVisitDate} />
      {tray}
    </div>
  );
};

export default Explore;
