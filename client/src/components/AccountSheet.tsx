import { useState } from 'react';
import type { Theme } from '../api/AuthApi';
import { useSession, useSignOut, useUpdateTheme } from '../queries/auth';
import Avatar from './Avatar';
import ChangePasswordForm from './ChangePasswordForm';
import NameEditor from './NameEditor';
import RadioGroup from './RadioGroup';
import Sheet from './Sheet';
import styles from './AccountSheet.module.css';

const SIGN_OUT_FAILED = "Couldn't sign out. Try again when you're online.";
const THEME_FAILED = "Couldn't save the appearance. Try again.";

const THEME_OPTIONS: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

type View = 'menu' | 'password';

const AccountSheet = () => {
  const { data: user } = useSession();
  const signOut = useSignOut();
  const updateTheme = useUpdateTheme();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>('menu');

  if (!user) return null;

  const close = () => {
    setOpen(false);
    setView('menu');
  };

  return (
    <>
      <button
        type='button'
        className={styles.button}
        aria-label='Account'
        onClick={() => setOpen(true)}
      >
        <Avatar user={user} />
      </button>
      {open && (
        <Sheet
          title={view === 'menu' ? 'Account' : 'Change password'}
          onClose={close}
        >
          {view === 'password' ? (
            <ChangePasswordForm onBack={() => setView('menu')} />
          ) : (
            <>
              <div className={styles.identity}>
                <Avatar user={user} />
                <NameEditor name={user.name} />
              </div>
              <div className={styles.section}>
                <h3 className={styles.label}>Appearance</h3>
                <RadioGroup
                  className={styles.theme}
                  label='Appearance'
                  options={THEME_OPTIONS}
                  value={user.theme}
                  onChange={(theme) => updateTheme.mutate(theme)}
                />
                {updateTheme.isError && (
                  <p
                    role='alert'
                    className={styles.error}
                  >
                    {THEME_FAILED}
                  </p>
                )}
              </div>
              <button
                type='button'
                className={styles.row}
                onClick={() => setView('password')}
              >
                Change password
              </button>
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
            </>
          )}
        </Sheet>
      )}
    </>
  );
};

export default AccountSheet;
