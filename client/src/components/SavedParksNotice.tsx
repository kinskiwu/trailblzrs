import { Link } from 'react-router';
import styles from './SavedParksNotice.module.css';

const SavedParksNotice = () => (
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
