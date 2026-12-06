import { Link } from 'react-router';
import styles from './NotFound.module.css';

const NotFound = () => (
  <div className={styles.screen}>
    <h1 className={styles.title}>Page not found</h1>
    <p>The page you are looking for does not exist.</p>
    <Link
      to='/'
      className={styles.link}
    >
      Back to Explore
    </Link>
  </div>
);

export default NotFound;
