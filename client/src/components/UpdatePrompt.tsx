import { useRegisterSW } from 'virtual:pwa-register/react';
import styles from './UpdatePrompt.module.css';

const UpdatePrompt = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div
      role='status'
      className={styles.banner}
    >
      <span className={styles.message}>Update available</span>
      <button
        type='button'
        className={styles.reload}
        onClick={() => void updateServiceWorker(true)}
      >
        Reload
      </button>
      <button
        type='button'
        className={styles.dismiss}
        aria-label='Dismiss'
        onClick={() => setNeedRefresh(false)}
      >
        ×
      </button>
    </div>
  );
};

export default UpdatePrompt;
