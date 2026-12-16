import { useRegisterSW } from 'virtual:pwa-register/react';
import styles from './UpdatePrompt.module.css';

const UpdatePrompt = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  // A live region must exist before its text arrives, or screen readers skip it.
  return (
    <div role='status'>
      {needRefresh && (
        <div className={styles.banner}>
          <span className={styles.message}>A new version is ready</span>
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
      )}
    </div>
  );
};

export default UpdatePrompt;
