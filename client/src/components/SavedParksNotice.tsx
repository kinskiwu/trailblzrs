import { Link } from 'react-router';
import styles from './SavedParksNotice.module.css';

const SavedParksNotice = ({ onRetry }: { onRetry?: () => void }) =>
  onRetry ? (
    <div
      className={styles.notice}
      role='alert'
    >
      <p>Failed to load saved parks</p>
      <button
        type='button'
        className={styles.action}
        onClick={onRetry}
      >
        Retry
      </button>
    </div>
  ) : (
    <div className={styles.notice}>
      <p>No saved parks yet</p>
      <Link
        to='/'
        className={styles.action}
      >
        Explore parks
      </Link>
    </div>
  );

export default SavedParksNotice;
