import { useExploreView } from '../hooks/useExploreView';
import styles from './ParksViewToggle.module.css';

export type ParksView = 'list' | 'map';

const VIEWS: { view: ParksView; label: string }[] = [
  { view: 'list', label: 'List' },
  { view: 'map', label: 'Map' },
];

const ParksViewToggle = ({ view }: { view: ParksView }) => {
  const { showView } = useExploreView();

  return (
    <nav
      aria-label='Parks view'
      className={styles.toggle}
    >
      {VIEWS.map(({ view: option, label }) => (
        <button
          key={option}
          type='button'
          aria-current={option === view ? 'page' : undefined}
          className={styles.option}
          onClick={() => showView(option)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
};

export default ParksViewToggle;
