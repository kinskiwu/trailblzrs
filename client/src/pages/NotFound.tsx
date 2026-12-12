import { Link } from 'react-router';
import { usePageHeading } from '../lib/usePageHeading';
import styles from './NotFound.module.css';

const PAGE_TITLE = 'Page not found';

const NotFound = () => {
  const headingRef = usePageHeading(PAGE_TITLE);

  return (
    <div className={styles.screen}>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className={styles.title}
      >
        {PAGE_TITLE}
      </h1>
      <p>The page you are looking for does not exist.</p>
      <Link
        to='/'
        className={styles.link}
      >
        Back to Explore
      </Link>
    </div>
  );
};

export default NotFound;
