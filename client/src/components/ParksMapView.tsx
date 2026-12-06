import { lazy, Suspense } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { filterParks, useParksFilters, useParksPage } from '../queries/parks';
import MapLoadBoundary from './MapLoadBoundary';
import Pagination from './Pagination';
import styles from './ParksMapView.module.css';

const ParksMap = lazy(() => import('./ParksMap'));

const ParksMapView = () => {
  const { page, state, query } = useParksFilters();
  const { data, isPending, isError } = useParksPage({ page, state });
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
            parks={filterParks(data, query)}
            selectedIds={selectedIds}
            canAdd={Boolean(visitDate)}
            onToggle={toggle}
          />
        </Suspense>
      </MapLoadBoundary>
      <div className={styles.pages}>
        <Pagination />
      </div>
    </>
  );
};

export default ParksMapView;
