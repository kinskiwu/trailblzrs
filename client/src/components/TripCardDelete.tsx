import { useState } from 'react';
import DeleteTripConfirm from './DeleteTripConfirm';
import { IconTrash } from './icons';
import Sheet from './Sheet';
import styles from './TripCardDelete.module.css';

const TripCardDelete = ({
  tripId,
  title,
}: {
  tripId: string;
  title: string;
}) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type='button'
        className={styles.button}
        aria-label={`Delete ${title}`}
        onClick={() => setOpen(true)}
      >
        <IconTrash />
      </button>
      {open && (
        <Sheet
          title='Delete trip'
          onClose={() => setOpen(false)}
        >
          <DeleteTripConfirm
            tripId={tripId}
            title={title}
            name={title}
            onCancel={() => setOpen(false)}
          />
        </Sheet>
      )}
    </>
  );
};

export default TripCardDelete;
