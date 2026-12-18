import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ADDED_PARKS_STATE_KEY, ADD_TO_TRIP_PARAM } from '../lib/addToTrip';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useIsOnline } from '../lib/useIsOnline';
import { useParksByIds } from '../queries/parks';
import { useCreateTrip } from '../queries/trips';
import PickedParksSheet from './PickedParksSheet';
import styles from './TripTray.module.css';

const CREATE_ERROR = "Couldn't create the trip. Try again.";
const OFFLINE_NOTE = "You're offline. Reconnect to create a trip.";

const TripTray = () => {
  const { pickedParkIds, clearPicks } = useTripDraft();
  const { data: parks = [] } = useParksByIds(pickedParkIds);
  const createTrip = useCreateTrip();
  const online = useIsOnline();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const addTo = params.get(ADD_TO_TRIP_PARAM);
  const [picksOpen, setPicksOpen] = useState(false);
  const count = pickedParkIds.length;
  if (count === 0) return null;

  const addToTrip = (tripId: string) => {
    navigate(`/trips/${tripId}/edit`, {
      state: { [ADDED_PARKS_STATE_KEY]: pickedParkIds },
    });
  };
  const create = () =>
    createTrip.mutate(pickedParkIds, {
      onSuccess: (tripId) => {
        navigate(`/trips/${tripId}/edit`);
        clearPicks();
      },
    });

  return (
    <div
      className={styles.dock}
      data-trip-tray
      data-hide-while-typing
    >
      <section
        className={styles.tray}
        aria-label='Your trip'
      >
        <div className={styles.text}>
          <button
            type='button'
            className={styles.count}
            aria-haspopup='dialog'
            onClick={(event) => {
              // Safari does not focus a clicked button, and Sheet returns focus to the focused element.
              event.currentTarget.focus();
              setPicksOpen(true);
            }}
          >
            {count} {count === 1 ? 'park' : 'parks'} picked
          </button>
          <span className={styles.names}>
            {pickedParkIds
              .map(
                (parkId) =>
                  parks.find((park) => park.parkId === parkId)?.name ?? parkId,
              )
              .join(', ')}
          </span>
        </div>
        <button
          type='button'
          className={styles.action}
          onClick={addTo ? () => addToTrip(addTo) : create}
          disabled={addTo ? false : createTrip.isPending || !online}
        >
          {addTo
            ? 'Add to trip'
            : createTrip.isPending
              ? 'Packing the van'
              : 'Create trip'}
        </button>
        {!addTo && !online && <p className={styles.error}>{OFFLINE_NOTE}</p>}
        {createTrip.isError && (
          <p
            role='alert'
            className={styles.error}
          >
            {CREATE_ERROR}
          </p>
        )}
      </section>
      {picksOpen && (
        <PickedParksSheet
          parks={parks}
          onClose={() => setPicksOpen(false)}
        />
      )}
    </div>
  );
};

export default TripTray;
