import EmptyState from './EmptyState';
import styles from './SavedParksNotice.module.css';

const SavedParksNotice = () => (
  <div className={styles.notice}>
    <EmptyState
      size='compact'
      art='hug'
      heading='Nothing saved yet.'
      body='Tap the heart on a park to keep it here.'
      action={{ label: 'Explore parks', to: '/' }}
    />
  </div>
);

export default SavedParksNotice;
