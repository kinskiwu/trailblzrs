import type { Park, ParkSelection } from '../types';
import styles from './TripTray.module.css';

const MAX_FACES = 3;

interface TripTrayProps {
  selected: ParkSelection[];
  parks: Park[];
  onPlan: () => void;
  onSave: () => void;
  saveLabel: string;
  isSaving: boolean;
}

const TripTray = ({
  selected,
  parks,
  onPlan,
  onSave,
  saveLabel,
  isSaving,
}: TripTrayProps) => {
  const count = selected.length;
  if (count === 0) return null;

  return (
    <div className={styles.dock}>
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
          <b className={styles.count}>
            {count} {count === 1 ? 'park' : 'parks'} picked
          </b>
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
    </div>
  );
};

export default TripTray;
