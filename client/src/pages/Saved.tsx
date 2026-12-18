import AccountSheet from '../components/AccountSheet';
import AddButton from '../components/AddButton';
import ErrorNotice from '../components/ErrorNotice';
import HeartButton from '../components/HeartButton';
import LoadingSkeleton from '../components/LoadingSkeleton';
import ParkDetail from '../components/ParkDetail';
import SavedParksNotice from '../components/SavedParksNotice';
import TripTray from '../components/TripTray';
import { useExploreView } from '../hooks/useExploreView';
import { useParkToggle } from '../hooks/useParkToggle';
import {
  npsImageSrcSet,
  npsImageUrl,
  TRIP_CARD_IMAGE_WIDTH,
  TRIP_CARD_IMAGE_WIDTHS,
} from '../lib/npsImage';
import { statesOf } from '../lib/statesOf';
import { usePageHeading } from '../lib/usePageHeading';
import { useSavedParks } from '../queries/favorites';
import { sortParks } from '../queries/parks';
import styles from './Saved.module.css';

// Two columns on a phone, three from 768 px, four from 1024 px; the 1200 px screen caps a card near 280 px.
const CARD_SIZES = '(min-width: 1024px) 280px, (min-width: 768px) 33vw, 50vw';

const Saved = () => {
  const savedParks = useSavedParks(true);
  const { isSelected, toggle } = useParkToggle();
  const { parkId: detailParkId, openPark, closePark } = useExploreView();
  const headingRef = usePageHeading('Saved');

  const parks = savedParks.data && sortParks(savedParks.data, 'name');
  const detailPark = parks?.find(({ parkId }) => parkId === detailParkId);

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className={styles.title}
        >
          Saved
        </h1>
        <AccountSheet />
      </header>
      {savedParks.isError && !parks ? (
        <ErrorNotice
          subject='your saved parks'
          error={savedParks.error}
          onRetry={() => void savedParks.retry()}
          className={styles.errorNotice}
        />
      ) : !parks ? (
        <LoadingSkeleton
          variant='park-card'
          label='Loading parks'
        />
      ) : parks.length === 0 ? (
        <SavedParksNotice />
      ) : (
        <ul className={styles.list}>
          {parks.map((park) => {
            const name = park.name ?? park.parkId;
            return (
              <li
                key={park.parkId}
                className={styles.row}
              >
                {park.image && (
                  <img
                    src={npsImageUrl(park.image, TRIP_CARD_IMAGE_WIDTH)}
                    srcSet={npsImageSrcSet(park.image, TRIP_CARD_IMAGE_WIDTHS)}
                    sizes={CARD_SIZES}
                    alt=''
                    loading='lazy'
                    decoding='async'
                    className={styles.photo}
                  />
                )}
                <button
                  type='button'
                  className={styles.open}
                  aria-label={`${name} details`}
                  onClick={() => openPark(park.parkId)}
                >
                  <span className={styles.text}>
                    <b className={styles.name}>{name}</b>
                    <small className={styles.state}>{statesOf(park)}</small>
                  </span>
                </button>
                <div className={styles.actions}>
                  <AddButton
                    size='sm'
                    tone='glass'
                    name={name}
                    selected={isSelected(park.parkId)}
                    onClick={() => toggle(park.parkId)}
                  />
                  <HeartButton
                    overlay
                    parkId={park.parkId}
                    parkName={name}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {detailPark && (
        <ParkDetail
          park={detailPark}
          selected={isSelected(detailPark.parkId)}
          onToggle={() => {
            toggle(detailPark.parkId);
            closePark();
          }}
          onClose={closePark}
        />
      )}
      <TripTray />
    </div>
  );
};

export default Saved;
