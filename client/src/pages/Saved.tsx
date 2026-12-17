import { useState } from 'react';
import { useNavigate } from 'react-router';
import AccountSheet from '../components/AccountSheet';
import AddButton from '../components/AddButton';
import ErrorNotice from '../components/ErrorNotice';
import HeartButton from '../components/HeartButton';
import LoadingSkeleton from '../components/LoadingSkeleton';
import ParkDetail from '../components/ParkDetail';
import SavedParksNotice from '../components/SavedParksNotice';
import TripTray from '../components/TripTray';
import VisitDateSheet from '../components/VisitDateSheet';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useExploreView } from '../hooks/useExploreView';
import { useParkToggle } from '../hooks/useParkToggle';
import { FACE_IMAGE_WIDTH, npsImageUrl } from '../lib/npsImage';
import { statesOf } from '../lib/statesOf';
import { usePageHeading } from '../lib/usePageHeading';
import { useSavedParks } from '../queries/favorites';
import { sortParks, useParksByIds } from '../queries/parks';
import styles from './Saved.module.css';

const Saved = () => {
  const savedParks = useSavedParks(true);
  const { parkSelections, addParkSelection, visitDate } = useTripDraft();
  const { data: pickedParks = [] } = useParksByIds(
    parkSelections.map(({ parkId }) => parkId),
  );
  const [pendingParkId, setPendingParkId] = useState<string | null>(null);
  const [dateSheetOpen, setDateSheetOpen] = useState(false);
  const { isSelected, toggle } = useParkToggle({
    onNeedVisitDate: (parkId) => {
      setPendingParkId(parkId);
      setDateSheetOpen(true);
    },
  });
  const { parkId: detailParkId, openPark, closePark } = useExploreView();
  const navigate = useNavigate();
  const headingRef = usePageHeading('Saved');

  const closeDateSheet = () => {
    setPendingParkId(null);
    setDateSheetOpen(false);
  };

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
                <button
                  type='button'
                  className={styles.open}
                  aria-label={`${name} details`}
                  onClick={() => openPark(park.parkId)}
                >
                  {park.image ? (
                    <img
                      src={npsImageUrl(park.image, FACE_IMAGE_WIDTH)}
                      alt=''
                      className={styles.photo}
                    />
                  ) : (
                    <span className={styles.photo} />
                  )}
                  <span className={styles.text}>
                    <b className={styles.name}>{name}</b>
                    <small className={styles.state}>{statesOf(park)}</small>
                  </span>
                </button>
                <HeartButton
                  parkId={park.parkId}
                  parkName={name}
                />
                <AddButton
                  size='sm'
                  name={name}
                  selected={isSelected(park.parkId)}
                  onClick={() => toggle(park.parkId)}
                />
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
      <TripTray
        selected={parkSelections}
        parks={pickedParks}
        visitDate={visitDate}
        onChangeDate={() => setDateSheetOpen(true)}
        actionLabel='Create trip'
        onAction={() => navigate('/plan')}
        isBusy={false}
      />
      {dateSheetOpen && (
        <VisitDateSheet
          onDone={() => {
            if (pendingParkId && visitDate)
              addParkSelection(pendingParkId, visitDate);
            closeDateSheet();
          }}
          onCancel={closeDateSheet}
        />
      )}
    </div>
  );
};

export default Saved;
