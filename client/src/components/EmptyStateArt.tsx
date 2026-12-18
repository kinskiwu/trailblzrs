import { useState } from 'react';
import van from '../assets/empty-state-van.png';
import styles from './EmptyStateArt.module.css';

const EmptyStateArt = ({ small = false }: { small?: boolean }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={small ? `${styles.art} ${styles.small}` : styles.art}
      aria-hidden='true'
      style={failed ? { visibility: 'hidden' } : undefined}
    >
      <span className={styles.shadow} />
      <img
        className={styles.van}
        src={van}
        alt=''
        width={128}
        height={121}
        onError={() => setFailed(true)}
      />
    </div>
  );
};

export default EmptyStateArt;
