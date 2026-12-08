import { lazy, Suspense } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParkPins, useParksFilters } from '../queries/parks';
import MapLoadBoundary from './MapLoadBoundary';
import styles from './ParksMapView.module.css';

const ParksMap = lazy(() => import('./ParksMap'));

const ParksMapView = () => {
  const { state, searchText } = useParksFilters();
  const { data, isPending, isError } = useParkPins({
    state: state ?? undefined,
    q: searchText,
  });
  const { parkSelections, addParkSelection, removeParkSelection, visitDate } =
    useTripDraft();

  if (isError && !data)
    return (
      <div
        className={styles.placeholder}
        role='alert'
      >
        Failed to load parks. Please try again.
      </div>
    );
  if (isPending) return <div className={styles.placeholder}>Loading...</div>;

  const selectedIds = parkSelections.map(({ parkId }) => parkId);
  const toggle = (parkId: string) => {
    if (selectedIds.includes(parkId)) removeParkSelection(parkId);
    else if (visitDate) addParkSelection(parkId, visitDate);
  };

  return (
    <>
      <MapLoadBoundary
        fallback={
          <div className={styles.placeholder}>The map failed to load</div>
        }
      >
        <Suspense
          fallback={<div className={styles.placeholder}>Loading map...</div>}
        >
          <ParksMap
            pins={data}
            selectedIds={selectedIds}
            canAdd={Boolean(visitDate)}
            onToggle={toggle}
          />
        </Suspense>
      </MapLoadBoundary>
    </>
  );
};

export default ParksMapView;
