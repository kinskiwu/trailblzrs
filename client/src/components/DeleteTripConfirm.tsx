import { useNavigate } from 'react-router';
import { useIsOnline } from '../lib/useIsOnline';
import { useDeleteTrip } from '../queries/trips';
import styles from './DeleteTripConfirm.module.css';

interface DeleteTripConfirmProps {
  tripId: string;
  title?: string;
  name?: string;
  onCancel: () => void;
}

// The promise outlives the sheet, so dismissing it mid-delete still lands on Trips with the Undo bar.
const DeleteTripConfirm = ({
  tripId,
  title,
  name,
  onCancel,
}: DeleteTripConfirmProps) => {
  const navigate = useNavigate();
  const online = useIsOnline();
  const deleteTrip = useDeleteTrip();

  return (
    <div className={styles.confirm}>
      <p className={styles.question}>
        {title ? `Delete "${title}"?` : 'Delete this trip?'}
      </p>
      <p className={styles.hint}>You can undo this right after.</p>
      {deleteTrip.isError && (
        <p
          role='alert'
          className={styles.error}
        >
          Couldn&apos;t delete. Try again.
        </p>
      )}
      <div className={styles.buttons}>
        <button
          type='button'
          className={styles.cancel}
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type='button'
          className={styles.delete}
          disabled={!online || deleteTrip.isPending}
          onClick={() =>
            deleteTrip
              .mutateAsync(tripId)
              .then(() =>
                navigate('/trips', {
                  replace: true,
                  state: { deletedTrip: { tripId, name } },
                }),
              )
              .catch(() => {})
          }
        >
          Delete
        </button>
      </div>
    </div>
  );
};

export default DeleteTripConfirm;
