import { useExploreView } from '../hooks/useExploreView';
import { useParkToggle } from '../hooks/useParkToggle';
import { useCurrentParks } from '../hooks/useCurrentParks';
import { useParksFilters } from '../hooks/useParksFilters';
import {
  ROW_IMAGE_WIDTH,
  ROW_IMAGE_WIDTHS,
  npsImageSrcSet,
  npsImageUrl,
} from '../lib/npsImage';
import { formatDistance } from '../lib/formatDistance';
import { statesOf } from '../lib/statesOf';
import { useParksByIds } from '../queries/parks';
import type { Park } from '../types';
import AddButton from './AddButton';
import HeartButton from './HeartButton';
import ErrorNotice from './ErrorNotice';
import EmptyState from './EmptyState';
import LoadingSkeleton from './LoadingSkeleton';
import PickedTag from './PickedTag';
import ParkDetail from './ParkDetail';
import LoadMoreParks from './LoadMoreParks';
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
  const { searchText } = useParksFilters();
  const catalog = useCurrentParks();
  const { isPending, isError, error } = catalog;
  const data = catalog.data?.parks;
  const isPlaceholderData = catalog.isPlaceholderData;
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
  const distanceOf = (park: Park) =>
    park.distanceMiles === undefined
      ? undefined
      : formatDistance(park.distanceMiles);
  const labelOf = (park: Park) =>
    `${[
      [nameOf(park), statesOf(park)].filter(Boolean).join(' '),
      distanceOf(park) && `${distanceOf(park)} away`,
    ]
      .filter(Boolean)
      .join(', ')} details`;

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
                aria-label={labelOf(park)}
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
                  {distanceOf(park) && (
                    <small className={styles.distance}>
                      {distanceOf(park)}
                    </small>
                  )}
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
            art='search'
            {...NO_PARKS_COPY[searchText ? 'search' : 'filters']}
          />
        </div>
      )}
      {data.length > 0 && !isPlaceholderData && catalog.data && (
        <LoadMoreParks
          loaded={data.length}
          total={catalog.data.total}
          pagesLoaded={catalog.data.pagesLoaded}
          hasNextPage={catalog.hasNextPage}
          isFetchingNextPage={catalog.isFetchingNextPage}
          isLoadMoreError={catalog.isFetchNextPageError}
          error={error}
          onLoadMore={catalog.fetchNextPage}
        />
      )}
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
