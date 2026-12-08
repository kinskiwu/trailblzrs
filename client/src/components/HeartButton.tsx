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
}

const HeartButton = ({ parkId, parkName }: HeartButtonProps) => {
  const { data: savedIds = [] } = useFavorites();
  const { mutate, error, reset } = useToggleFavorite();
  const saved = savedIds.includes(parkId);

  return (
    <span className={styles.heart}>
      <button
        type='button'
        className={styles.button}
        aria-label={`Save ${parkName}`}
        aria-pressed={saved}
        onClick={() => {
          reset();
          mutate({ parkId, saved: !saved });
        }}
      >
        <IconHeart />
      </button>
      {error && (
        <span
          role='status'
          className={styles.failure}
        >
          {favoriteFailureMessage(error)}
        </span>
      )}
    </span>
  );
};

export default HeartButton;
