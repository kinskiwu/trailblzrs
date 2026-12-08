import { useState } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { sortParks, useParksFilters, useParksPage } from '../queries/parks';
import type { Park } from '../types';
import AddButton from './AddButton';
import { IconPin } from './icons';
import PhotoCard from './PhotoCard';
import ParkDetail from './ParkDetail';
import Pagination from './Pagination';
import styles from './ParksList.module.css';

const locationOf = (park: Park) =>
  [park.city, park.state].filter(Boolean).join(', ');

const ParksList = ({ onNeedVisitDate }: { onNeedVisitDate: () => void }) => {
  const { page, state, sortBy, searchText, isSearchSettled } =
    useParksFilters();
  const { data, isPending, isError, isPlaceholderData } = useParksPage(
    { page, state, q: searchText },
    { enabled: isSearchSettled },
  );
  const { parkSelections, addParkSelection, removeParkSelection, visitDate } =
    useTripDraft();
  const [detailParkId, setDetailParkId] = useState<string>();

  if (isError && !data)
    return (
      <div
        className={styles.message}
        role='alert'
      >
        Failed to load parks. Please try again.
      </div>
    );
  if (isPending) return <div className={styles.message}>Loading...</div>;

  const isSelected = (park: Park) =>
    parkSelections.some(({ parkId }) => parkId === park.parkId);
  const toggle = (park: Park) => {
    if (isSelected(park)) removeParkSelection(park.parkId);
    else if (visitDate) addParkSelection(park.parkId, visitDate);
    else onNeedVisitDate();
  };

  const parks = sortParks(data, sortBy);
  const [featured, ...more] = parks;
  const detailPark = parks.find(({ parkId }) => parkId === detailParkId);
  const nameOf = (park: Park) => park.name ?? park.parkId;

  return (
    <>
      {featured ? (
        <>
          <h2 className={styles.section}>Featured</h2>
          <PhotoCard
            image={featured.image}
            credit={featured.imageCredit}
            title={nameOf(featured)}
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
                      aria-label={[nameOf(park), park.state, 'details']
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setDetailParkId(park.parkId)}
                    >
                      {park.image ? (
                        <img
                          src={park.image}
                          alt=''
                          loading='lazy'
                          className={styles.photo}
                        />
                      ) : (
                        <span className={styles.photo} />
                      )}
                      <b className={styles.name}>{nameOf(park)}</b>{' '}
                      <small className={styles.state}>{park.state}</small>
                    </button>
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
            : searchText
              ? 'No parks match your search.'
              : 'No parks found.'}
        </p>
      )}
      <Pagination />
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
