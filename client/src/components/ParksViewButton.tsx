import { useExploreView } from '../hooks/useExploreView';
import { IconList, IconMap } from './icons';
import styles from './ParksViewButton.module.css';

const ParksViewButton = () => {
  const { view, showView } = useExploreView();
  const target = view === 'map' ? 'list' : 'map';
  const Icon = target === 'map' ? IconMap : IconList;

  return (
    <button
      type='button'
      className={styles.button}
      onClick={() => showView(target)}
    >
      <Icon
        width={18}
        height={18}
      />
      {target === 'map' ? 'Map' : 'List'}
    </button>
  );
};

export default ParksViewButton;
