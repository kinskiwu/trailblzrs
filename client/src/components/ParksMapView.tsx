import { lazy, Suspense } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParkToggle } from '../hooks/useParkToggle';
import { useParksFilters } from '../hooks/useParksFilters';
import { savedPins } from '../lib/savedPins';
import { useSavedParks } from '../queries/favorites';
import { useParkPins } from '../queries/parks';
import MapLoadBoundary from './MapLoadBoundary';
import SavedParksNotice from './SavedParksNotice';
import styles from './ParksMapView.module.css';

const ParksMap = lazy(() => import('./ParksMap'));

const ParksMapView = ({
  onNeedVisitDate,
}: {
  onNeedVisitDate: (parkId: string) => void;
}) => {
  const { state, searchText, saved } = useParksFilters();
  const catalog = useParkPins(
    { state: state ?? undefined, q: searchText },
    { enabled: !saved },
  );
  const savedParks = useSavedParks(saved);
  const { isPending, isError } = saved ? savedParks : catalog;
  const data = saved
    ? savedParks.data && savedPins(savedParks.data)
    : catalog.data;
  const { parkSelections } = useTripDraft();
  const { toggle } = useParkToggle({ onNeedVisitDate });

  if (saved && isError && !data)
    return (
      <div className={styles.placeholder}>
        <SavedParksNotice onRetry={savedParks.retry} />
      </div>
    );
  if (isError && !data)
    return (
      <div
        className={styles.placeholder}
        role='alert'
      >
        Failed to load parks. Please try again.
      </div>
    );
  if (isPending || !data)
    return <div className={styles.placeholder}>Loading...</div>;
  if (saved && savedParks.data?.length === 0)
    return (
      <div className={styles.placeholder}>
        <SavedParksNotice />
      </div>
    );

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
            onToggle={toggle}
          />
        </Suspense>
      </MapLoadBoundary>
    </>
  );
};

export default ParksMapView;
