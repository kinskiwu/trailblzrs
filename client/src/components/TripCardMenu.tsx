import { useState } from 'react';
import { Link } from 'react-router';
import type { TripSummary } from '../types';
import DeleteTripConfirm from './DeleteTripConfirm';
import { IconMore } from './icons';
import Sheet from './Sheet';
import styles from './TripCardMenu.module.css';

type View = 'menu' | 'confirm';

const TripCardMenu = ({
  summary,
  title,
}: {
  summary: TripSummary;
  title: string;
}) => {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>('menu');
  const close = () => {
    setOpen(false);
    setView('menu');
  };

  return (
    <>
      <button
        type='button'
        className={styles.button}
        aria-label={`More options for ${title}`}
        onClick={() => setOpen(true)}
      >
        <IconMore />
      </button>
      {open && (
        <Sheet
          title={title}
          onClose={close}
        >
          {view === 'confirm' ? (
            <DeleteTripConfirm
              tripId={summary.tripId}
              title={title}
              name={title}
              onCancel={close}
            />
          ) : (
            <>
              <Link
                to={`/trips/${summary.tripId}/edit`}
                replace
                className={styles.row}
              >
                Edit trip
              </Link>
              <button
                type='button'
                className={`${styles.row} ${styles.danger}`}
                onClick={() => setView('confirm')}
              >
                Delete trip
              </button>
            </>
          )}
        </Sheet>
      )}
    </>
  );
};

export default TripCardMenu;
