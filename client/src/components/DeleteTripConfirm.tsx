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

// Replaces the current history entry, so Back never returns to a sheet or a page for the deleted trip.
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
            deleteTrip.mutate(tripId, {
              onSuccess: () =>
                navigate('/trips', {
                  replace: true,
                  state: { deletedTrip: { tripId, name } },
                }),
            })
          }
        >
          Delete
        </button>
      </div>
    </div>
  );
};

export default DeleteTripConfirm;
