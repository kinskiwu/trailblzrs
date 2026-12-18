import { useExploreView } from '../hooks/useExploreView';
import styles from './ParksViewButton.module.css';

const ParksViewButton = () => {
  const { view, showView } = useExploreView();
  const target = view === 'map' ? 'list' : 'map';

  return (
    <button
      type='button'
      className={styles.button}
      onClick={() => showView(target)}
    >
      {target === 'map' ? 'Map' : 'List'}
    </button>
  );
};

export default ParksViewButton;
