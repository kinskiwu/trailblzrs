import { useEffect } from 'react';
import { useExploreView } from '../hooks/useExploreView';
import { useParkToggle } from '../hooks/useParkToggle';
import { useParksFilters } from '../hooks/useParksFilters';
import {
  ROW_IMAGE_WIDTH,
  ROW_IMAGE_WIDTHS,
  npsImageSrcSet,
  npsImageUrl,
} from '../lib/npsImage';
import { statesOf } from '../lib/statesOf';
import { useParksByIds, useParksPage } from '../queries/parks';
import type { Park } from '../types';
import AddButton from './AddButton';
import HeartButton from './HeartButton';
import ErrorNotice from './ErrorNotice';
import EmptyState from './EmptyState';
import LoadingSkeleton from './LoadingSkeleton';
import PickedTag from './PickedTag';
import ParkDetail from './ParkDetail';
import Pagination from './Pagination';
import styles from './ParksList.module.css';

const NO_PARKS_COPY = {
  search: {
    heading: 'No parks match that search.',
    body: 'Try a shorter name or fewer filters.',
  },
  filters: {
    heading: 'No parks match these filters.',
    body: 'Clear a filter to see more.',
  },
};

// The row thumbnail is 72 px wide in `.photo`.
const ROW_SIZES = '72px';

const ParksList = () => {
  const { page, setPage, filters, sortBy, searchText, isSearchSettled } =
    useParksFilters();
  const catalog = useParksPage(
    { ...filters, page, sort: sortBy },
    { enabled: isSearchSettled },
  );
  const { isPending, isError, error } = catalog;
  const data = catalog.data?.parks;
  const isPlaceholderData = catalog.isPlaceholderData;
  const pageCount = catalog.data?.pageCount ?? 0;
  const lastPage = Math.max(pageCount, 1);
  const isPastLastPage =
    catalog.isSuccess && !catalog.isPlaceholderData && page > lastPage;
  const { isSelected, toggle } = useParkToggle();
  const {
    parkId: detailParkId,
    openPark: openDetail,
    closePark: closeDetail,
  } = useExploreView();

  const isDetailOnPage = data?.some(({ parkId }) => parkId === detailParkId);
  const detailById = useParksByIds(
    detailParkId && !isDetailOnPage ? [detailParkId] : [],
  );

  useEffect(() => {
    if (isPastLastPage) setPage(lastPage, { replace: true });
  }, [isPastLastPage, lastPage, setPage]);

  if (isError && !data)
    return (
      <ErrorNotice
        subject='parks'
        error={error}
        onRetry={() => void catalog.refetch()}
        className={styles.errorNotice}
      />
    );
  if (isPending || !data)
    return (
      <div className={styles.message}>
        <LoadingSkeleton
          variant='park-card'
          label='Loading parks'
        />
      </div>
    );

  const detailPark =
    data.find(({ parkId }) => parkId === detailParkId) ??
    detailById.data?.find(({ parkId }) => parkId === detailParkId);
  const nameOf = (park: Park) => park.name ?? park.parkId;

  return (
    <>
      {data.length > 0 ? (
        <ul className={styles.list}>
          {data.map((park) => (
            <li
              key={park.parkId}
              className={styles.row}
            >
              <button
                type='button'
                className={styles.open}
                aria-label={[nameOf(park), statesOf(park), 'details']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => openDetail(park.parkId)}
              >
                {park.image ? (
                  <img
                    src={npsImageUrl(park.image, ROW_IMAGE_WIDTH)}
                    srcSet={npsImageSrcSet(park.image, ROW_IMAGE_WIDTHS)}
                    sizes={ROW_SIZES}
                    alt={park.imageAlt ?? ''}
                    loading='lazy'
                    decoding='async'
                    className={styles.photo}
                  />
                ) : (
                  <span className={styles.photo} />
                )}
                <span className={styles.text}>
                  <b className={styles.name}>{nameOf(park)}</b>
                  <small className={styles.state}>{statesOf(park)}</small>
                  {isSelected(park.parkId) && <PickedTag />}
                </span>
              </button>
              <HeartButton
                parkId={park.parkId}
                parkName={nameOf(park)}
              />
              <AddButton
                size='sm'
                name={nameOf(park)}
                selected={isSelected(park.parkId)}
                onClick={() => toggle(park.parkId)}
              />
            </li>
          ))}
        </ul>
      ) : isPlaceholderData ? (
        <div className={styles.message}>
          <LoadingSkeleton
            variant='park-card'
            label='Loading parks'
          />
        </div>
      ) : (
        <div className={styles.message}>
          <EmptyState
            size='inline'
            {...NO_PARKS_COPY[searchText ? 'search' : 'filters']}
          />
        </div>
      )}
      {data.length > 0 && <Pagination pageCount={pageCount} />}
      {detailPark && (
        <ParkDetail
          park={detailPark}
          selected={isSelected(detailPark.parkId)}
          onToggle={() => {
            toggle(detailPark.parkId);
            closeDetail();
          }}
          onClose={closeDetail}
        />
      )}
    </>
  );
};

export default ParksList;
