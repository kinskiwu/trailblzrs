import { lazy, Suspense } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParkToggle } from '../hooks/useParkToggle';
import { useParkPins, useParksFilters } from '../queries/parks';
import MapLoadBoundary from './MapLoadBoundary';
import styles from './ParksMapView.module.css';

// The map offers no add button without a date, so there is nobody to ask.
const ignore = () => {};

const ParksMap = lazy(() => import('./ParksMap'));

const ParksMapView = () => {
  const { state, searchText } = useParksFilters();
  const { data, isPending, isError } = useParkPins({
    state: state ?? undefined,
    q: searchText,
  });
  const { parkSelections, visitDate } = useTripDraft();
  const { toggle } = useParkToggle({ onNeedVisitDate: ignore });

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
