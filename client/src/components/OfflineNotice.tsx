import { IconCloudOff } from './icons';
import styles from './OfflineNotice.module.css';

const NOTES = {
  offline: "You're offline. Anything you've opened before still works.",
  server:
    "Trailblzrs can't be reached right now. Anything you've opened before still works.",
};

const OfflineNotice = ({
  reason = 'offline',
  className,
}: {
  reason?: keyof typeof NOTES;
  className?: string;
}) => (
  <p
    role='status'
    className={`${styles.note} ${className ?? ''}`}
  >
    <IconCloudOff />
    {NOTES[reason]}
  </p>
);

export default OfflineNotice;
