import { Link, useLocation } from 'react-router';
import styles from './ParksViewToggle.module.css';

export type ParksView = 'list' | 'map';

const VIEWS: { view: ParksView; label: string; path: string }[] = [
  { view: 'list', label: 'List', path: '/' },
  { view: 'map', label: 'Map', path: '/map' },
];

const ParksViewToggle = ({ view }: { view: ParksView }) => {
  const { search } = useLocation();

  return (
    <nav
      aria-label='Parks view'
      className={view === 'map' ? styles.floating : styles.inline}
    >
      {VIEWS.map(({ view: option, label, path }) => (
        <Link
          key={option}
          to={{ pathname: path, search }}
          aria-current={option === view ? 'page' : undefined}
          className={styles.option}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
};

export default ParksViewToggle;
