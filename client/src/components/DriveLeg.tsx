import { formatDriveTime } from '../lib/formatDriveTime';
import { keepTogether } from '../lib/keepTogether';
import type { RouteLeg } from '../types';
import { IconCar } from './icons';
import styles from './DriveLeg.module.css';

interface DriveLegProps {
  drive: RouteLeg;
  label?: string;
}

const DriveLeg = ({ drive, label }: DriveLegProps) => (
  <li
    className={styles.leg}
    role='presentation'
  >
    <IconCar />
    {[
      label,
      keepTogether(formatDriveTime(drive.driveMinutes)),
      keepTogether(`${Math.round(drive.distanceMiles)} mi`),
    ]
      .filter(Boolean)
      .join(' · ')}
  </li>
);

export default DriveLeg;
