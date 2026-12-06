import { useState } from 'react';
import { useNavigate } from 'react-router';
import ActionControls from '../components/ActionControls';
import ParksList from '../components/ParksList';
import ParksMapView from '../components/ParksMapView';
import ParksViewToggle, { type ParksView } from '../components/ParksViewToggle';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useSaveTrip } from '../queries/trips';
import styles from './Parks.module.css';

const CREATE_ERROR = 'Failed to create trip. Please try again.';
const EDIT_ERROR = "Couldn't save your trip. Try again.";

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
  const [tripError, setTripError] = useState<string | null>(null);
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

      // Clear selections after successful trip creation
      clearParkSelections();

      // Navigate to the trip page
      navigate(`/trips/${tripId}`);
    } catch (err) {
      setTripError(editingTripId ? EDIT_ERROR : CREATE_ERROR);
      console.error('Error saving trip:', (err as Error).message);
    }
  };

  return (
    <div className='parks-page'>
      <h2 className='page-title'>
        <span className='icon'>🥾</span> Explore Parks
      </h2>
      <ActionControls />
      <div className='selected-count'>
        {parkSelections.length} {parkSelections.length === 1 ? 'park' : 'parks'}{' '}
        selected
      </div>
      {editingTripId && (
        <button
          onClick={() => {
            stopEditing();
            clearParkSelections();
            setTripError(null);
          }}
        >
          Cancel editing
        </button>
      )}
      {tripError && (
        <div className='error'>
          <span>{tripError}</span>
          <button onClick={handleSaveTrip}>Retry</button>
        </div>
      )}
      <div className={view === 'map' ? styles.stage : undefined}>
        <ParksViewToggle view={view} />
        {view === 'map' ? <ParksMapView /> : <ParksList />}
      </div>
      <button
        onClick={handleSaveTrip}
        disabled={parkSelections.length < 1 || isSavingTrip}
        className={`create-trip-button ${isSavingTrip ? 'loading' : ''}`}
      >
        {isSavingTrip
          ? 'Packing your virtual backpack..'
          : editingTripId
            ? 'Save changes'
            : 'Create Trip'}
      </button>
      <button
        onClick={() => navigate('/plan')}
        disabled={parkSelections.length < 1}
        className='create-trip-button'
      >
        Plan road trip
      </button>
    </div>
  );
};

export default Parks;
