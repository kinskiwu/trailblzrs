import { useEffect, useState } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { CARD_IMAGE_WIDTH, npsImageUrl } from '../lib/npsImage';
import { statesOf } from '../lib/statesOf';
import { useSavedParks } from '../queries/favorites';
import { sortParks, useParksFilters, useParksPage } from '../queries/parks';
import type { Park } from '../types';
import AddButton from './AddButton';
import HeartButton from './HeartButton';
import { IconPin } from './icons';
import PhotoCard from './PhotoCard';
import ParkDetail from './ParkDetail';
import Pagination from './Pagination';
import styles from './ParksList.module.css';

// The address city belongs to the address state, which a multi-state trail's office may not share.
const locationOf = (park: Park) => {
  const states = statesOf(park);
  return states === park.state
    ? [park.city, states].filter(Boolean).join(', ')
    : states;
};

const ParksList = ({ onNeedVisitDate }: { onNeedVisitDate: () => void }) => {
  const { page, setPage, state, saved, sortBy, searchText, isSearchSettled } =
    useParksFilters();
  const catalog = useParksPage(
    { page, state, q: searchText, sort: sortBy },
    { enabled: isSearchSettled && !saved },
  );
  const savedParks = useSavedParks(saved);
  const { isPending, isError } = saved ? savedParks : catalog;
  const data = saved ? savedParks.data : catalog.data?.parks;
  const isPlaceholderData = !saved && catalog.isPlaceholderData;
  const pageCount = catalog.data?.pageCount ?? 0;
  const lastPage = Math.max(pageCount, 1);
  const isPastLastPage =
    !saved &&
    catalog.isSuccess &&
    !catalog.isPlaceholderData &&
    page > lastPage;
  const { parkSelections, addParkSelection, removeParkSelection, visitDate } =
    useTripDraft();
  const [detailParkId, setDetailParkId] = useState<string>();

  useEffect(() => {
    if (isPastLastPage) setPage(lastPage, { replace: true });
  }, [isPastLastPage, lastPage, setPage]);

  if (isError && !data)
    return (
      <div
        className={styles.message}
        role='alert'
      >
        Failed to load parks. Please try again.
      </div>
    );
  if (isPending || !data)
    return <div className={styles.message}>Loading...</div>;

  const isSelected = (park: Park) =>
    parkSelections.some(({ parkId }) => parkId === park.parkId);
  const toggle = (park: Park) => {
    if (isSelected(park)) removeParkSelection(park.parkId);
    else if (visitDate) addParkSelection(park.parkId, visitDate);
    else onNeedVisitDate();
  };

  const parks = saved ? sortParks(data, sortBy) : data;
  const [featured, ...more] = parks;
  const detailPark = parks.find(({ parkId }) => parkId === detailParkId);
  const nameOf = (park: Park) => park.name ?? park.parkId;

  return (
    <>
      {featured ? (
        <>
          <h2 className={styles.section}>Featured</h2>
          <PhotoCard
            image={
              featured.image && npsImageUrl(featured.image, CARD_IMAGE_WIDTH)
            }
            imageAlt={featured.imageAlt}
            credit={featured.imageCredit}
            title={nameOf(featured)}
            badge={
              <span className={styles.corner}>
                <HeartButton
                  parkId={featured.parkId}
                  parkName={nameOf(featured)}
                />
              </span>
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
                selected={isSelected(featured)}
                onClick={() => toggle(featured)}
              />
            }
            height={360}
            onOpen={() => setDetailParkId(featured.parkId)}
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
                      onClick={() => setDetailParkId(park.parkId)}
                    >
                      {park.image ? (
                        <img
                          src={npsImageUrl(park.image, CARD_IMAGE_WIDTH)}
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
                        selected={isSelected(park)}
                        onClick={() => toggle(park)}
                      />
                    </span>
                  </article>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <p className={styles.message}>
          {isPlaceholderData
            ? 'Loading...'
            : saved
              ? 'No saved parks yet.'
              : searchText
                ? 'No parks match your search.'
                : 'No parks found.'}
        </p>
      )}
      {!saved && <Pagination pageCount={pageCount} />}
      {detailPark && (
        <ParkDetail
          park={detailPark}
          selected={isSelected(detailPark)}
          onToggle={() => {
            toggle(detailPark);
            setDetailParkId(undefined);
          }}
          onClose={() => setDetailParkId(undefined)}
        />
      )}
    </>
  );
};

export default ParksList;
