import { useEffect } from 'react';
import { useExploreView } from '../hooks/useExploreView';
import { useParkToggle } from '../hooks/useParkToggle';
import { useParksFilters } from '../hooks/useParksFilters';
import {
  CARD_IMAGE_WIDTH,
  COVER_IMAGE_WIDTHS,
  SHELF_IMAGE_WIDTH,
  SHELF_IMAGE_WIDTHS,
  npsImageSrcSet,
  npsImageUrl,
} from '../lib/npsImage';
import { statesOf } from '../lib/statesOf';
import { useSavedParks } from '../queries/favorites';
import { sortParks, useParksByIds, useParksPage } from '../queries/parks';
import type { Park } from '../types';
import AddButton from './AddButton';
import HeartButton from './HeartButton';
import ErrorNotice from './ErrorNotice';
import { IconPin } from './icons';
import EmptyState from './EmptyState';
import LoadingSkeleton from './LoadingSkeleton';
import PhotoCard from './PhotoCard';
import PickedTag from './PickedTag';
import ParkDetail from './ParkDetail';
import Pagination from './Pagination';
import SavedParksNotice from './SavedParksNotice';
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

// Card width: `.screen` in Explore.module.css caps at 1200 px with a 20 px `--gutter` each side.
// Below 768 px the 333 px is a deliberate budget cap: 3x phones load the 1000w photo, for the 500 KB first-viewport target in Phase 5 of docs/design/2026-12-13-next-features.md.
const FEATURED_SIZES =
  '(min-width: 1200px) 1160px, (max-width: 767px) 333px, calc(100vw - 40px)';

// From 1024 px the shelf is three columns with a 20 px gap; below that each card is 160 px, and 2x and 3x screens both load 480w.
const SHELF_SIZES =
  '(min-width: 1024px) calc((min(100vw, 1200px) - 80px) / 3), 160px';

// The address city belongs to the address state, which a multi-state trail's office may not share.
const locationOf = (park: Park) => {
  const states = statesOf(park);
  return states === park.state
    ? [park.city, states].filter(Boolean).join(', ')
    : states;
};

const ParksList = ({
  onNeedVisitDate,
}: {
  onNeedVisitDate: (parkId: string) => void;
}) => {
  const { page, setPage, filters, saved, sortBy, searchText, isSearchSettled } =
    useParksFilters();
  const catalog = useParksPage(
    { ...filters, page, sort: sortBy },
    { enabled: isSearchSettled && !saved },
  );
  const savedParks = useSavedParks(saved);
  const { isPending, isError, error } = saved ? savedParks : catalog;
  const data = saved ? savedParks.data : catalog.data?.parks;
  const isPlaceholderData = !saved && catalog.isPlaceholderData;
  const pageCount = catalog.data?.pageCount ?? 0;
  const lastPage = Math.max(pageCount, 1);
  const isPastLastPage =
    !saved &&
    catalog.isSuccess &&
    !catalog.isPlaceholderData &&
    page > lastPage;
  const { isSelected, visitDateOf, toggle } = useParkToggle({
    onNeedVisitDate,
  });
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
        subject={saved ? 'your saved parks' : 'parks'}
        error={error}
        onRetry={saved ? savedParks.retry : () => void catalog.refetch()}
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

  const parks = saved ? sortParks(data, sortBy) : data;
  if (saved && parks.length === 0) return <SavedParksNotice />;
  const [featured, ...more] = parks;
  const detailPark =
    parks.find(({ parkId }) => parkId === detailParkId) ??
    detailById.data?.find(({ parkId }) => parkId === detailParkId);
  const nameOf = (park: Park) => park.name ?? park.parkId;
  const pickTag = (parkId: string) => {
    const visitDate = visitDateOf(parkId);
    return visitDate && <PickedTag visitDate={visitDate} />;
  };

  return (
    <>
      {featured ? (
        <>
          <h2 className={styles.section}>Featured</h2>
          <PhotoCard
            image={
              featured.image && npsImageUrl(featured.image, CARD_IMAGE_WIDTH)
            }
            imageSrcSet={
              featured.image &&
              npsImageSrcSet(featured.image, COVER_IMAGE_WIDTHS)
            }
            imageSizes={FEATURED_SIZES}
            priority
            imageAlt={featured.imageAlt}
            credit={featured.imageCredit}
            title={nameOf(featured)}
            badge={
              <>
                {pickTag(featured.parkId)}
                <span className={styles.corner}>
                  <HeartButton
                    parkId={featured.parkId}
                    parkName={nameOf(featured)}
                  />
                </span>
              </>
            }
            subtitle={
              <>
                <IconPin width={14} />
                {locationOf(featured)}
              </>
            }
            action={
              <AddButton
                name={nameOf(featured)}
                selected={isSelected(featured.parkId)}
                onClick={() => toggle(featured.parkId)}
              />
            }
            height={360}
            onOpen={() => openDetail(featured.parkId)}
          />
          {more.length > 0 && (
            <>
              <h2 className={styles.section}>More parks</h2>
              <div className={styles.shelf}>
                {more.map((park) => (
                  <article
                    key={park.parkId}
                    className={styles.mini}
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
                          src={npsImageUrl(park.image, SHELF_IMAGE_WIDTH)}
                          srcSet={npsImageSrcSet(
                            park.image,
                            SHELF_IMAGE_WIDTHS,
                          )}
                          sizes={SHELF_SIZES}
                          alt={park.imageAlt ?? ''}
                          loading='lazy'
                          decoding='async'
                          className={styles.photo}
                        />
                      ) : (
                        <span className={styles.photo} />
                      )}
                      <b className={styles.name}>{nameOf(park)}</b>{' '}
                      <small className={styles.state}>{statesOf(park)}</small>
                    </button>
                    <span className={styles.picked}>
                      {pickTag(park.parkId)}
                    </span>
                    <span className={styles.heart}>
                      <HeartButton
                        parkId={park.parkId}
                        parkName={nameOf(park)}
                      />
                    </span>
                    <span className={styles.add}>
                      <AddButton
                        size='sm'
                        name={nameOf(park)}
                        selected={isSelected(park.parkId)}
                        onClick={() => toggle(park.parkId)}
                      />
                    </span>
                  </article>
                ))}
              </div>
            </>
          )}
        </>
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
      {!saved && featured && <Pagination pageCount={pageCount} />}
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
