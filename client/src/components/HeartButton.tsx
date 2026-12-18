import {
  favoriteFailureMessage,
  useFavorites,
  useToggleFavorite,
} from '../queries/favorites';
import { IconHeart } from './icons';
import styles from './HeartButton.module.css';

interface HeartButtonProps {
  parkId: string;
  parkName: string;
  overlay?: boolean;
}

const HeartButton = ({
  parkId,
  parkName,
  overlay = false,
}: HeartButtonProps) => {
  const { data: savedIds = [] } = useFavorites();
  const { mutate, error, reset } = useToggleFavorite();
  const saved = savedIds.includes(parkId);

  return (
    <span className={styles.heart}>
      <button
        type='button'
        className={[styles.button, overlay && styles.overlay]
          .filter(Boolean)
          .join(' ')}
        aria-label={`Save ${parkName}`}
        aria-pressed={saved}
        onClick={() => {
          reset();
          mutate({ parkId, saved: !saved });
        }}
      >
        <IconHeart />
      </button>
      <span
        role='status'
        className={styles.failure}
      >
        {error && favoriteFailureMessage(error)}
      </span>
    </span>
  );
};

export default HeartButton;
