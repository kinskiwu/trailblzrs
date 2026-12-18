import type { SessionUser } from '../api/AuthApi';
import { avatarColourIndex } from '../lib/avatarColour';
import styles from './Avatar.module.css';

const Avatar = ({ user }: { user: Pick<SessionUser, 'userId' | 'name'> }) => {
  const colour = avatarColourIndex(user.userId);

  return (
    <span
      aria-hidden='true'
      data-testid='account-avatar'
      className={styles.avatar}
      style={{
        background: `var(--avatar-${colour})`,
        color: `var(--on-avatar-${colour})`,
      }}
    >
      {user.name.trim().charAt(0).toUpperCase()}
    </span>
  );
};

export default Avatar;
