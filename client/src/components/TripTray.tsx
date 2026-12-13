import { useState } from 'react';
import { formatVisitDate } from '../lib/visitDate';
import type { Park, ParkSelection } from '../types';
import PickedParksSheet from './PickedParksSheet';
import styles from './TripTray.module.css';

const MAX_FACES = 3;

interface TripTrayProps {
  selected: ParkSelection[];
  parks: Park[];
  visitDate: string | null;
  onChangeDate: () => void;
  onPlan: () => void;
  onSave: () => void;
  saveLabel: string;
  isSaving: boolean;
}

const TripTray = ({
  selected,
  parks,
  visitDate,
  onChangeDate,
  onPlan,
  onSave,
  saveLabel,
  isSaving,
}: TripTrayProps) => {
  const [picksOpen, setPicksOpen] = useState(false);
  const count = selected.length;
  if (count === 0 && !visitDate) return null;

  const dateLine = (
    <p className={styles.date}>
      {visitDate ? `Adding for ${formatVisitDate(visitDate)}` : 'No date yet'}
      {' · '}
      <button
        type='button'
        className={styles.change}
        onClick={onChangeDate}
      >
        {visitDate ? 'Change' : 'Set'}
      </button>
    </p>
  );

  if (count === 0) return <div className={styles.dock}>{dateLine}</div>;

  return (
    <div className={styles.dock}>
      {dateLine}
      <section
        className={styles.tray}
        aria-label='Your trip'
      >
        <div className={styles.faces}>
          {selected.slice(0, MAX_FACES).map(({ parkId }) => {
            const park = parks.find((candidate) => candidate.parkId === parkId);
            return park?.image ? (
              <img
                key={parkId}
                src={park.image}
                alt={park.name ?? ''}
                className={styles.face}
              />
            ) : (
              <span
                key={parkId}
                className={styles.face}
              />
            );
          })}
        </div>
        <div className={styles.text}>
          <button
            type='button'
            className={styles.count}
            aria-haspopup='dialog'
            onClick={(event) => {
              // Safari does not focus a clicked button, and Sheet returns focus to the focused element.
              event.currentTarget.focus();
              setPicksOpen(true);
            }}
          >
            {count} {count === 1 ? 'park' : 'parks'} picked
          </button>
          <button
            type='button'
            className={styles.save}
            onClick={onSave}
            disabled={isSaving}
          >
            {saveLabel}
          </button>
        </div>
        <button
          type='button'
          className={styles.plan}
          onClick={onPlan}
        >
          Plan trip
        </button>
      </section>
      {picksOpen && (
        <PickedParksSheet
          parks={parks}
          onClose={() => setPicksOpen(false)}
        />
      )}
    </div>
  );
};

export default TripTray;
