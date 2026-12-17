import { lazy, Suspense } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParkToggle } from '../hooks/useParkToggle';
import { useParksFilters } from '../hooks/useParksFilters';
import { useParkPins } from '../queries/parks';
import ErrorNotice from './ErrorNotice';
import LoadingSkeleton from './LoadingSkeleton';
import MapLoadBoundary from './MapLoadBoundary';
import styles from './ParksMapView.module.css';

const ParksMap = lazy(() => import('./ParksMap'));

const ParksMapView = ({
  onNeedVisitDate,
}: {
  onNeedVisitDate: (parkId: string) => void;
}) => {
  const { filters } = useParksFilters();
  const { data, isPending, isError, error, refetch } = useParkPins(filters);
  const { parkSelections } = useTripDraft();
  const { toggle } = useParkToggle({ onNeedVisitDate });

  if (isError && !data)
    return (
      <div className={styles.placeholder}>
        <ErrorNotice
          subject='parks'
          error={error}
          onRetry={() => void refetch()}
          className={styles.errorNotice}
        />
      </div>
    );
  if (isPending || !data)
    return (
      <div className={styles.loading}>
        <LoadingSkeleton
          variant='map'
          label='Loading the map'
        />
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
            <div className={styles.loading}>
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
