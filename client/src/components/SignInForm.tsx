import { useState, type FormEvent } from 'react';
import { httpStatusOf } from '../lib/httpStatusOf';
import { isNetworkError } from '../lib/isNetworkError';
import { useSignIn } from '../queries/auth';
import styles from './SignInForm.module.css';

// Better Auth answers a wrong password and an unknown email with the same 401.
const FAILURE_BY_STATUS: Partial<Record<number, string>> = {
  401: "That email and password don't match.",
  429: 'Too many tries. Wait a few seconds, then try again.',
};
const UNAVAILABLE = "Couldn't sign in. Try again in a moment.";
const UNREACHABLE =
  "Couldn't reach Trailblzrs. Check your connection and try again.";

const failureMessage = (error: unknown) =>
  FAILURE_BY_STATUS[httpStatusOf(error) ?? 0] ??
  (isNetworkError(error) ? UNREACHABLE : UNAVAILABLE);

const SignInForm = () => {
  const signIn = useSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    signIn.mutate({ email, password });
  };

  return (
    <form
      className={styles.form}
      onSubmit={submit}
    >
      <label className={styles.field}>
        Email
        <input
          type='email'
          name='email'
          autoComplete='username'
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        Password
        <input
          type='password'
          name='password'
          autoComplete='current-password'
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {signIn.isError && (
        <p
          role='alert'
          className={styles.error}
        >
          {failureMessage(signIn.error)}
        </p>
      )}
      <button
        type='submit'
        className={styles.submit}
        disabled={signIn.isPending}
      >
        Sign in
      </button>
    </form>
  );
};

export default SignInForm;
