import { IconPaw } from './icons';
import styles from './PickedTag.module.css';

const PickedTag = () => (
  <span className={styles.tag}>
    <IconPaw
      width={14}
      height={14}
    />
    Picked
  </span>
);

export default PickedTag;
