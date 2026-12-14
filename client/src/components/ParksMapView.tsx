import { lazy, Suspense } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParkToggle } from '../hooks/useParkToggle';
import { isInVisitWindow } from '../lib/visitDate';
import { useParkPins, useParksFilters } from '../queries/parks';
import MapLoadBoundary from './MapLoadBoundary';
import styles from './ParksMapView.module.css';

// The map offers no add button without a date in the window, so there is nobody to ask.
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
