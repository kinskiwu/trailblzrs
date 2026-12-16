import { lazy, Suspense } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParkToggle } from '../hooks/useParkToggle';
import { useParksFilters } from '../hooks/useParksFilters';
import { savedPins } from '../lib/savedPins';
import { useSavedParks } from '../queries/favorites';
import { useParkPins } from '../queries/parks';
import ErrorNotice from './ErrorNotice';
import LoadingSkeleton from './LoadingSkeleton';
import MapLoadBoundary from './MapLoadBoundary';
import SavedParksNotice from './SavedParksNotice';
import styles from './ParksMapView.module.css';

const ParksMap = lazy(() => import('./ParksMap'));

const ParksMapView = ({
  onNeedVisitDate,
}: {
  onNeedVisitDate: (parkId: string) => void;
}) => {
  const { filters, saved } = useParksFilters();
  const catalog = useParkPins(filters, { enabled: !saved });
  const savedParks = useSavedParks(saved);
  const { isPending, isError, error } = saved ? savedParks : catalog;
  const data = saved
    ? savedParks.data && savedPins(savedParks.data)
    : catalog.data;
  const { parkSelections } = useTripDraft();
  const { toggle } = useParkToggle({ onNeedVisitDate });

  if (isError && !data)
    return (
      <div className={styles.placeholder}>
        <ErrorNotice
          subject={saved ? 'your saved parks' : 'parks'}
          error={error}
          onRetry={saved ? savedParks.retry : () => void catalog.refetch()}
          className={styles.errorNotice}
        />
      </div>
    );
  if (isPending || !data)
    return (
      <div className={styles.placeholder}>
        <LoadingSkeleton
          variant='map'
          label='Loading the map'
        />
      </div>
    );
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
          <div className={styles.placeholder}>
            The map didn&apos;t load. Check your connection and reload.
          </div>
        }
      >
        <Suspense
          fallback={
            <div className={styles.placeholder}>
              <LoadingSkeleton
                variant='map'
                label='Loading the map'
              />
            </div>
          }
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
