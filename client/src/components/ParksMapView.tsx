import { lazy, Suspense } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParkToggle } from '../hooks/useParkToggle';
import { useParksFilters } from '../hooks/useParksFilters';
import { savedPins } from '../lib/savedPins';
import { isInVisitWindow } from '../lib/visitDate';
import { useSavedParks } from '../queries/favorites';
import { useParkPins } from '../queries/parks';
import MapLoadBoundary from './MapLoadBoundary';
import SavedParksNotice from './SavedParksNotice';
import styles from './ParksMapView.module.css';

// The map offers no add button without a date in the window, so there is nobody to ask.
const ignore = () => {};

const ParksMap = lazy(() => import('./ParksMap'));

const ParksMapView = () => {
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
  const { parkSelections, visitDate } = useTripDraft();
  const { toggle } = useParkToggle({ onNeedVisitDate: ignore });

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
  // eslint-disable-next-line @eslint-react/purity -- the window follows the clock past midnight
  const canAdd = visitDate !== null && isInVisitWindow(visitDate, new Date());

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
            canAdd={canAdd}
            onToggle={toggle}
          />
        </Suspense>
      </MapLoadBoundary>
    </>
  );
};

export default ParksMapView;
