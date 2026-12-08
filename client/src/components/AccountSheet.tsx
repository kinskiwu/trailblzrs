import { useState } from 'react';
import { useSession, useSignOut } from '../queries/auth';
import Sheet from './Sheet';
import styles from './AccountSheet.module.css';

const SIGN_OUT_FAILED = "Couldn't sign out. Try again when you're online.";

const AccountSheet = () => {
  const { data: user } = useSession();
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);

  if (!user) return null;

  return (
    <>
      <button
        type='button'
        className={styles.button}
        aria-label='Account'
        onClick={() => setOpen(true)}
      >
        {user.name.trim().charAt(0).toUpperCase()}
      </button>
      {open && (
        <Sheet
          title='Account'
          onClose={() => setOpen(false)}
        >
          <p className={styles.name}>{user.name}</p>
          {signOut.isError && (
            <p
              role='alert'
              className={styles.error}
            >
              {SIGN_OUT_FAILED}
            </p>
          )}
          <button
            type='button'
            className={styles.signOut}
            disabled={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            Sign out
          </button>
        </Sheet>
      )}
    </>
  );
};

export default AccountSheet;
