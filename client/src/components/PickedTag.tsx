import { longVisitDate, shortVisitDate } from '../lib/visitDate';
import { IconPaw } from './icons';
import styles from './PickedTag.module.css';

const PickedTag = ({ visitDate }: { visitDate: string }) => (
  <span className={styles.tag}>
    <IconPaw
      width={14}
      height={14}
    />
    <span aria-hidden='true'>{shortVisitDate(visitDate)}</span>
    <span className={styles.visuallyHidden}>
      Visiting {longVisitDate(visitDate)}
    </span>
  </span>
);

export default PickedTag;
