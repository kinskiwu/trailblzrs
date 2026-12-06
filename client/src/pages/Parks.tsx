import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { IconBag, IconMap } from '../components/icons';
import ParksList from '../components/ParksList';
import ParksMapView from '../components/ParksMapView';
import ParksSearch from '../components/ParksSearch';
import ParksViewToggle, { type ParksView } from '../components/ParksViewToggle';
import TripTray from '../components/TripTray';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParksFilters, useParksByIds } from '../queries/parks';
import { useSaveTrip } from '../queries/trips';
import styles from './Parks.module.css';

const CREATE_ERROR = 'Failed to create trip. Please try again.';
const EDIT_ERROR = "Couldn't save your trip. Try again.";

const StateChip = () => {
  const { state, setState } = useParksFilters();

  return (
    <div className={styles.chips}>
      <button
        type='button'
        className={styles.chip}
        aria-pressed={!state}
        onClick={() => setState(null)}
      >
        All
      </button>
      {state && (
        <button
          type='button'
          className={styles.chip}
          aria-pressed
          onClick={() => setState(null)}
        >
          {state}
        </button>
      )}
    </div>
  );
};

const Parks = ({ view = 'list' }: { view?: ParksView }) => {
  const {
    parkSelections,
    clearParkSelections,
    setCurrentTripId,
    plannedRoute,
    vehicle,
    editingTripId,
    stopEditing,
  } = useTripDraft();
  const { mutateAsync: saveTrip, isPending: isSavingTrip } = useSaveTrip();
  const { data: pickedParks = [] } = useParksByIds(
    parkSelections.map(({ parkId }) => parkId),
  );
  const [tripError, setTripError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const navigate = useNavigate();

  const handleSaveTrip = async () => {
    setTripError(null);
    try {
      const tripId = await saveTrip({
        parkSelections,
        ...(plannedRoute && { route: plannedRoute }),
        ...(plannedRoute && vehicle && { vehicle }),
      });
      setCurrentTripId(tripId);
      stopEditing();
      clearParkSelections();
      navigate(`/trips/${tripId}`);
    } catch (err) {
      setTripError(editingTripId ? EDIT_ERROR : CREATE_ERROR);
      console.error('Error saving trip:', (err as Error).message);
    }
  };

  const search = (
    <ParksSearch
      filtersOpen={filtersOpen}
      onFiltersOpenChange={setFiltersOpen}
    />
  );

  if (view === 'map')
    return (
      <div className={styles.mapScreen}>
        <ParksMapView />
        <div className={styles.overlay}>
          {search}
          <ParksViewToggle view={view} />
        </div>
      </div>
    );

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Plan your next road trip</p>
          <h1 className={styles.title}>Where to?</h1>
        </div>
        <nav
          className={styles.shortcuts}
          aria-label='Shortcuts'
        >
          <Link
            to='/map'
            className={styles.shortcut}
            aria-label='Map'
          >
            <IconMap />
          </Link>
          <Link
            to='/trips'
            className={styles.shortcut}
            aria-label='My trips'
          >
            <IconBag />
          </Link>
        </nav>
      </header>
      {search}
      <StateChip />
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
            Retry
          </button>
        </div>
      )}
      <ParksList onNeedVisitDate={() => setFiltersOpen(true)} />
      <TripTray
        selected={parkSelections}
        parks={pickedParks}
        onPlan={() => navigate('/plan')}
        onSave={handleSaveTrip}
        saveLabel={
          isSavingTrip
            ? 'Packing your virtual backpack..'
            : editingTripId
              ? 'Save changes'
              : 'Create trip'
        }
        isSaving={isSavingTrip}
      />
    </div>
  );
};

export default Parks;
