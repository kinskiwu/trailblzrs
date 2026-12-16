import van from '../assets/empty-state-van.png';
import styles from './EmptyStateArt.module.css';

const EmptyStateArt = () => (
  <div
    className={styles.art}
    aria-hidden='true'
  >
    <span className={styles.shadow} />
    <img
      className={styles.van}
      src={van}
      alt=''
      width={128}
      height={121}
    />
  </div>
);

export default EmptyStateArt;
