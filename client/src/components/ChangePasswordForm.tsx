import { useState, type FormEvent } from 'react';
import { httpStatusOf } from '../lib/httpStatusOf';
import { isNetworkError } from '../lib/isNetworkError';
import { useChangePassword } from '../queries/auth';
import styles from './AccountSheet.module.css';

// Match MIN_PASSWORD_LENGTH and MAX_PASSWORD_LENGTH in server/src/auth.ts.
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MISMATCH = "The new passwords don't match.";
const SAVED = 'Password changed.';
// Better Auth answers every password failure with 400 and a code (checked in server/__tests__/auth.integration.ts).
const FAILURE_BY_CODE: Partial<Record<string, string>> = {
  INVALID_PASSWORD: "That isn't your current password.",
  PASSWORD_TOO_SHORT: `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
  PASSWORD_TOO_LONG: `Use at most ${MAX_PASSWORD_LENGTH} characters.`,
};
const TOO_MANY_TRIES = 'Too many tries. Wait a few seconds, then try again.';
const TOO_MANY_REQUESTS = 429;
const UNAVAILABLE = "Couldn't change the password. Try again in a moment.";
const UNREACHABLE =
  "Couldn't reach Trailblzrs. Check your connection and try again.";

const codeOf = (error: unknown): string =>
  (error as { response?: { data?: { code?: string } } } | null)?.response?.data
    ?.code ?? '';

const failureMessage = (error: unknown) => {
  if (httpStatusOf(error) === TOO_MANY_REQUESTS) return TOO_MANY_TRIES;
  return (
    FAILURE_BY_CODE[codeOf(error)] ??
    (isNetworkError(error) ? UNREACHABLE : UNAVAILABLE)
  );
};

const NO_PASSWORDS = { current: '', next: '', confirmation: '' };

const ChangePasswordForm = ({ onBack }: { onBack: () => void }) => {
  const changePassword = useChangePassword();
  const [passwords, setPasswords] = useState(NO_PASSWORDS);
  const [mismatch, setMismatch] = useState(false);

  const field = (name: keyof typeof NO_PASSWORDS) => ({
    value: passwords[name],
    onChange: (event: { target: { value: string } }) =>
      setPasswords({ ...passwords, [name]: event.target.value }),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    changePassword.reset();
    const different = passwords.next !== passwords.confirmation;
    setMismatch(different);
    if (different) return;
    changePassword.mutate(
      { currentPassword: passwords.current, newPassword: passwords.next },
      { onSuccess: () => setPasswords(NO_PASSWORDS) },
    );
  };

  return (
    <form
      className={styles.form}
      onSubmit={submit}
    >
      <label className={styles.field}>
        Current password
        <input
          type='password'
          name='current-password'
          autoComplete='current-password'
          required
          {...field('current')}
        />
      </label>
      <label className={styles.field}>
        New password
        <input
          type='password'
          name='new-password'
          autoComplete='new-password'
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={MAX_PASSWORD_LENGTH}
          required
          {...field('next')}
        />
      </label>
      <label className={styles.field}>
        Confirm new password
        <input
          type='password'
          name='confirm-password'
          autoComplete='new-password'
          maxLength={MAX_PASSWORD_LENGTH}
          required
          {...field('confirmation')}
        />
      </label>
      {mismatch && (
        <p
          role='alert'
          className={styles.error}
        >
          {MISMATCH}
        </p>
      )}
      {!mismatch && changePassword.isError && (
        <p
          role='alert'
          className={styles.error}
        >
          {failureMessage(changePassword.error)}
        </p>
      )}
      {changePassword.isSuccess && (
        <p
          role='status'
          className={styles.success}
        >
          {SAVED}
        </p>
      )}
      <div className={styles.buttons}>
        <button
          type='button'
          className={styles.secondary}
          onClick={onBack}
        >
          Back
        </button>
        <button
          type='submit'
          className={styles.primary}
          disabled={changePassword.isPending}
        >
          Save password
        </button>
      </div>
    </form>
  );
};

export default ChangePasswordForm;
