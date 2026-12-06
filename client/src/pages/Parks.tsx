import { useState } from 'react';
import { useNavigate } from 'react-router';
import ActionControls from '../components/ActionControls';
import ParksList from '../components/ParksList';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useSaveTrip } from '../queries/trips';

const Parks = () => {
  const {
    parkSelections,
    clearParkSelections,
    setCurrentTripId,
    plannedRoute,
    vehicle,
  } = useTripDraft();
  const { mutateAsync: createTrip, isPending: isCreatingTrip } = useSaveTrip();
  const [tripError, setTripError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleCreateTrip = async () => {
    if (parkSelections.length < 5) {
      setTripError('Please select at least 5 parks.');
      return;
    }

    try {
      const tripId = await createTrip({
        parkSelections,
        ...(plannedRoute && { route: plannedRoute }),
        ...(plannedRoute && vehicle && { vehicle }),
      });
      setCurrentTripId(tripId);

      // Clear selections after successful trip creation
      clearParkSelections();

      // Navigate to the trip page
      navigate(`/trips/${tripId}`);
    } catch (err) {
      setTripError('Failed to create trip. Please try again.');
      console.error('Error creating trip:', (err as Error).message);
    }
  };

  return (
    <div className='parks-page'>
      <h2 className='page-title'>
        <span className='icon'>🥾</span> Explore Parks
      </h2>
      <ActionControls />
      <div className='selected-count'>
        Selected Parks: {parkSelections.length}/5
      </div>
      {tripError && <div className='error'>{tripError}</div>}
      <ParksList />
      <button
        onClick={handleCreateTrip}
        disabled={parkSelections.length < 5 || isCreatingTrip}
        className={`create-trip-button ${isCreatingTrip ? 'loading' : ''}`}
      >
        {isCreatingTrip ? 'Packing your virtual backpack..' : 'Create Trip'}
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
